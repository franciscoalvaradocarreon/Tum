import { expect, test, type Page } from '@playwright/test'
import { createHmac } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const ADMIN = {
  email: process.env.TUM_E2E_ADMIN_EMAIL ?? 'lucia@estudionorte.mx',
  password: process.env.TUM_E2E_ADMIN_PASSWORD ?? 'tum2026',
}
const BASE_URL = process.env.TUM_E2E_BASE_URL ?? 'http://127.0.0.1:5180'
const API_URL = process.env.TUM_E2E_API_URL ?? 'http://127.0.0.1:4000/api'
const ANA = {
  email: process.env.TUM_E2E_ANA_EMAIL ?? 'ana@estudionorte.mx',
  password: process.env.TUM_E2E_ANA_PASSWORD ?? 'tum2026',
}
const stamp = Date.now()
const invitedEmail = `e2e-${stamp}@example.com`
const invitedPassword = 'e2e2026xxx'
const newPassword = 'e2e2026-nueva'
const taskTitle = `E2E tablero ${stamp}`
const assignedTitle = `E2E notificación ${stamp}`


function base32(value: string) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const normalized = value.toUpperCase().replace(/=+$/, '')
  let buffer = 0
  let bits = 0
  const bytes: number[] = []
  for (const char of normalized) {
    const index = alphabet.indexOf(char)
    if (index < 0) continue
    buffer = (buffer << 5) | index
    bits += 5
    if (bits >= 8) {
      bytes.push((buffer >> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(bytes)
}

function totp(secret: string) {
  const counter = Math.floor(Date.now() / 30000)
  const data = Buffer.alloc(8)
  data.writeBigUInt64BE(BigInt(counter))
  const digest = createHmac('sha1', base32(secret)).update(data).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const value = digest.readUInt32BE(offset) & 0x7fffffff
  return String(value % 1_000_000).padStart(6, '0')
}

test.describe.configure({ mode: 'serial' })

async function login(page: Page, email = ADMIN.email, password = ADMIN.password) {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  await page.goto('/')
  await page.getByLabel('Correo').fill(email)
  await page.locator('input[aria-label="Contraseña"]').fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.waitForSelector('.app-main')
}

async function openTicketSection(page: Page, label: 'Bandeja' | 'Reportes' | 'Configuración') {
  if (!(await page.locator('#tickets-subnav').isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  }
  await page.locator('#tickets-subnav').getByRole('button', { name: label, exact: true }).click()
}

async function openPlanningSection(page: Page, label: 'Gantt' | 'Carga' | 'Cumplimiento' | 'Calendario') {
  if (!(await page.locator('#planning-subnav').isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  }
  await page.locator('#planning-subnav').getByRole('button', { name: label, exact: true }).click()
}

async function createTask(page: Page, title: string, assignee?: string) {
  await page.getByRole('button', { name: 'Nueva tarea' }).click()
  const modal = page.locator('.modal').last()
  await modal.getByLabel('Título').fill(title)
  if (assignee) {
    await modal.getByLabel('Responsable').click()
    await page.getByRole('option', { name: new RegExp(assignee) }).click()
  }
  await modal.getByRole('button', { name: /^Crear / }).click()
  await expect(modal).toBeHidden()
  if (await page.locator('.drawer').isVisible().catch(() => false)) {
    await page.locator('.drawer').getByRole('button', { name: 'Cerrar' }).click()
  }
}

test('rota las seis portadas por semana', async ({ page }) => {
  const cases = [
    ['2026-12-02T12:00:00', 'sprint'],
    ['2026-12-07T12:00:00', 'flow'],
    ['2026-12-14T12:00:00', 'route'],
    ['2026-12-21T12:00:00', 'timeline'],
    ['2026-12-28T12:00:00', 'paper'],
    ['2027-01-04T12:00:00', 'recommended'],
  ] as const
  for (const [date, variant] of cases) {
    await page.clock.install({ time: new Date(date) })
    await page.goto('/')
    await expect(page.locator('.auth__preview')).toHaveAttribute('data-variant', variant)
  }
})

test('login y carga del espacio', async ({ page }) => {
  await login(page)
  await expect(page.locator('.topbar')).toContainText('Atlas')
})

test('agrupa las vistas de tareas bajo Trabajo', async ({ page }) => {
  await login(page)
  const group = page.getByRole('button', { name: 'Trabajo', exact: true })
  const subnav = page.locator('#work-subnav')
  await expect(group).toHaveAttribute('aria-expanded', 'true')
  await expect(subnav).toBeVisible()
  await expect(subnav.getByRole('button')).toHaveText(['Tablero', 'Backlog', 'Roadmap', 'Informes'])
  await group.click()
  await expect(subnav).toBeHidden()
  await expect(group).toHaveAttribute('aria-expanded', 'false')
  await group.click()
  await expect(subnav).toBeVisible()
  await subnav.getByRole('button', { name: 'Roadmap', exact: true }).click()
  await expect(page).toHaveURL(/#\/roadmap$/)
  await expect(page.getByRole('heading', { name: 'Roadmap', exact: true })).toBeVisible()
})

test('muestra el pulso de Planificación, Chat, Tickets y CRM', async ({ page }) => {
  await login(page)
  const cards = page.locator('.overview-pulse__card')
  await expect(cards).toHaveCount(4)
  await expect(cards.filter({ hasText: 'Planificación' })).toBeVisible()
  await expect(cards.filter({ hasText: 'Chat' })).toBeVisible()
  await expect(cards.filter({ hasText: 'Tickets' })).toBeVisible()
  await expect(cards.filter({ hasText: 'CRM' })).toBeVisible()
  await cards.filter({ hasText: 'Chat' }).getByRole('button', { name: 'Abrir chat', exact: true }).click()
  await expect(page).toHaveURL(/#\/chat$/)
})

test('personaliza y ordena los widgets del Resumen', async ({ page, browser }) => {
  await login(page)
  await page.waitForSelector('.overview-widgets')
  await expect(page.locator('.overview-widget')).toHaveCount(8)
  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  let modal = page.locator('.modal').last()
  await expect(modal.getByRole('heading', { name: 'Personalizar resumen' })).toBeVisible()
  await modal.getByRole('checkbox', { name: 'Mostrar Chat' }).uncheck()
  const upTickets = modal.getByRole('button', { name: 'Subir Tickets', exact: true })
  await upTickets.click()
  await upTickets.click()
  await modal.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(modal).toBeHidden()
  await expect(page.locator('.overview-widget')).toHaveCount(7)
  await expect(page.locator('.overview-widget--chat')).toHaveCount(0)
  await expect(page.locator('.overview-widget').nth(1)).toContainText('Tickets')

  await page.reload()
  await page.waitForSelector('.overview-widget')
  await expect(page.locator('.overview-widget')).toHaveCount(7)
  await expect(page.locator('.overview-widget').nth(1)).toContainText('Tickets')

  const other = await browser.newPage()
  await login(other)
  await other.waitForSelector('.overview-widget')
  await expect(other.locator('.overview-widget')).toHaveCount(7)
  await expect(other.locator('.overview-widget').nth(1)).toContainText('Tickets')
  await other.close()

  await page.getByRole('button', { name: 'Personalizar', exact: true }).click()
  modal = page.locator('.modal').last()
  await modal.getByRole('button', { name: 'Restablecer', exact: true }).click()
  await modal.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(modal).toBeHidden()
  await expect(page.locator('.overview-widget')).toHaveCount(8)
  await expect(page.locator('.overview-widget--chat')).toHaveCount(1)
})

test('configura las preferencias de correo', async ({ page }) => {
  await login(page)
  await page.getByLabel('Preferencias de correo').click()
  let modal = page.locator('.modal').last()
  const master = modal.locator('.preference-row').filter({ hasText: 'Recibir avisos por correo' }).locator('input')
  if (!(await master.isChecked())) await master.check()
  const comments = modal.locator('.preference-row').filter({ hasText: 'Comentarios en tareas que sigo' }).locator('input')
  if (!(await comments.isChecked())) await comments.check()
  await modal.getByRole('button', { name: 'Guardar preferencias' }).click()
  await expect(modal).toBeHidden()

  await page.getByLabel('Preferencias de correo').click()
  modal = page.locator('.modal').last()
  await expect(
    modal.locator('.preference-row').filter({ hasText: 'Comentarios en tareas que sigo' }).locator('input')
  ).toBeChecked()
  await modal.getByRole('button', { name: 'Cancelar' }).click()
})

test('muestra el panel de épicas y su jerarquía', async ({ page }) => {
  const epicTitle = `E2E épica ${stamp}`
  await login(page)
  await page.getByRole('button', { name: 'Nueva tarea' }).click()
  const modal = page.locator('.modal').last()
  await modal.getByLabel('Tipo').click()
  await page.getByRole('option', { name: /Épica/ }).click()
  await modal.getByLabel('Título').fill(epicTitle)
  await modal.getByRole('button', { name: /^Crear / }).click()
  await expect(modal).toBeHidden()
  if (await page.locator('.drawer').isVisible().catch(() => false)) {
    await page.locator('.drawer').getByRole('button', { name: 'Cerrar' }).click()
  }
  await page.getByRole('button', { name: 'Roadmap', exact: true }).click()
  await page.getByRole('button', { name: 'Épicas', exact: true }).click()
  await expect(page.locator('.epic-card').filter({ hasText: epicTitle })).toBeVisible()
})

test('agrupa el tablero en swimlanes horizontales', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.getByLabel('Agrupar por swimlane').click()
  await page.getByRole('option', { name: 'Por responsable', exact: true }).click()
  await expect(page.locator('.swimlane-board')).toBeVisible()
  await expect(page.locator('.swimlane').first()).toBeVisible()
})

test('login y tablero caben en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByLabel('Correo')).toBeVisible()
  await login(page)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

test('crea un espacio vacío y ofrece el primer proyecto', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Cambiar espacio de trabajo' }).click()
  await page.getByLabel('Nombre del nuevo espacio').fill(`Espacio ${Date.now()}`)
  await page.getByRole('button', { name: 'Crear', exact: true }).click()
  await expect(page.locator('.empty-workspace')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Crear proyecto' })).toBeVisible()
})

test('cambia los colores de la aplicación y los conserva', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: /Colores del sistema/ }).click()
  await page.getByRole('option', { name: /Emerald \+ Mint/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'esmeralda')
  await page.reload()
  await expect(page.getByRole('button', { name: /Colores del sistema/ })).toContainText('Emerald + Mint')
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'esmeralda')
  await page.getByLabel('Correo').fill(ADMIN.email)
  await page.locator('input[aria-label="Contraseña"]').fill(ADMIN.password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.waitForSelector('.app-main')
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'esmeralda')
})

test('cambia a modo oscuro desde el login', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: 'Activar modo oscuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Activar modo claro' })).toBeVisible()
})

test('importa CSV y guarda un filtro JQL', async ({ page }) => {
  const imported = `E2E CSV ${stamp}`
  await login(page)
  await page.getByRole('button', { name: 'Backlog', exact: true }).click()
  await page.locator('input[type="file"]').setInputFiles({
    name: 'tareas.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      `title,description,type,priority,points,labels\n"${imported}","Importada por E2E",task,high,2,csv\n`,
    ),
  })
  await expect(page.getByText('1 tareas importadas')).toBeVisible()

  await page.getByLabel('Filtro JQL').fill('priority:high')
  await page.getByRole('button', { name: 'Guardar filtro', exact: true }).click()
  await page.getByLabel('Nombre del filtro').fill('Alta prioridad')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('Filtro compartido guardado')).toBeVisible()
})

test('mantiene el foco en la descripción al crear una tarea', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Nueva tarea' }).click()
  const modal = page.locator('.modal').last()
  const description = modal.getByLabel('Descripción')
  await description.fill('Contexto de la tarea')
  await page.waitForTimeout(5000)
  await page.keyboard.type(' ampliado')
  await expect(description).toHaveValue('Contexto de la tarea ampliado')
  await expect(modal.getByLabel('Título')).toHaveValue('')
})

test('escapa XSS en títulos y comentarios', async ({ page }) => {
  const payload = `<img src=x onerror="window.__xss='title'"> XSS ${stamp}`
  const commentPayload = `<script>window.__xss='comment'</script>`
  let dialogs = 0
  page.on('dialog', async (dialog) => {
    dialogs += 1
    await dialog.dismiss()
  })

  await login(page)
  await createTask(page, payload)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await expect(page.locator('.card__title').filter({ hasText: 'XSS' }).first()).toBeVisible()

  await page.locator('.card__title').filter({ hasText: 'XSS' }).first().click()
  await page.getByRole('textbox', { name: 'Comentario' }).fill(commentPayload)
  await page.getByRole('button', { name: 'Comentar', exact: true }).click()
  await expect(page.locator('.comment__text').filter({ hasText: '<script>' }).first()).toBeVisible()

  expect(await page.evaluate(() => (window as unknown as { __xss?: string }).__xss)).toBeUndefined()
  expect(dialogs).toBe(0)
})

test('crea una tarea y aparece en el tablero', async ({ page }) => {
  await login(page)
  await createTask(page, taskTitle)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await expect(page.locator('.board-columns')).toBeVisible()
  await expect(page.getByText('Por hacer', { exact: true })).toBeVisible()
  await expect(page.getByText(taskTitle)).toBeVisible()
})

test('invita por correo y acepta la invitación', async ({ page, browser }) => {
  await login(page)
  await page.getByLabel('Miembros del proyecto').click()
  const modal = page.locator('.modal').last()
  await modal.getByLabel('Correo para invitar').fill(invitedEmail)
  await modal.getByRole('button', { name: 'Invitar', exact: true }).click()
  const link = modal.locator('a.link-inline').first()
  await expect(link).toBeVisible()
  const href = await link.getAttribute('href')
  expect(href).toContain('/#/invite/')
  await modal.locator('.modal__foot .btn--secondary').click()

  const invitedContext = await browser.newContext()
  const invitedPage = await invitedContext.newPage()
  await invitedPage.goto(href!)
  await invitedPage.getByLabel('Tu nombre si eres nuevo').fill('E2E User')
  await invitedPage.getByLabel('Contraseña').fill(invitedPassword)
  await invitedPage.getByRole('button', { name: 'Aceptar invitación' }).click()
  await invitedPage.waitForSelector('.app-main')
  await expect(invitedPage.locator('.topbar')).toContainText('Atlas')
  await invitedContext.close()
})

test('asigna una tarea y el responsable recibe la notificación', async ({ page, browser }) => {
  await login(page)
  await createTask(page, assignedTitle, 'Ana Ortega')
  const anaContext = await browser.newContext({ baseURL: BASE_URL })
  const anaPage = await anaContext.newPage()
  await login(anaPage, ANA.email, ANA.password)
  await anaPage.getByLabel('Notificaciones').click()
  await expect(anaPage.getByText(/te asignó/).first()).toBeVisible()
  await anaPage.getByLabel('Archivar notificación').first().click()
  await anaPage.getByRole('tab', { name: /Archivadas/ }).click()
  await expect(anaPage.getByText(/te asignó/).first()).toBeVisible()
  await anaContext.close()
})

test('autocompleta menciones en comentarios', async ({ page }) => {
  const mentionTask = `E2E menciones ${stamp}`
  await login(page)
  await createTask(page, mentionTask)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.getByText(mentionTask).first().click()
  const composer = page.getByLabel('Comentario')
  await composer.fill('@Ana')
  await expect(page.getByRole('option', { name: /Ana Ortega/ })).toBeVisible()
  await page.getByRole('option', { name: /Ana Ortega/ }).click()
  await expect(composer).toHaveValue('@Ana Ortega ')
})

test('adjunta archivos a una tarea y a un comentario', async ({ page }) => {
  const attachmentTask = `E2E adjuntos ${stamp}`
  await login(page)
  await createTask(page, attachmentTask)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.getByText(attachmentTask).first().click()
  await expect(page.locator('.drawer')).toBeVisible()

  const files = page.locator('input[type="file"]')
  await files.nth(0).setInputFiles({
    name: 'adjunto-tarea.png',
    mimeType: 'image/png',
    buffer: Buffer.from([1, 2, 3, 4]),
  })
  await expect(page.getByText('adjunto-tarea.png')).toBeVisible()

  await page.getByLabel('Comentario').fill('Comentario con archivo')
  await files.nth(1).setInputFiles({
    name: 'adjunto-comentario.png',
    mimeType: 'image/png',
    buffer: Buffer.from([5, 6, 7]),
  })
  await page.getByRole('button', { name: 'Comentar', exact: true }).click()
  await expect(page.getByText('Comentario con archivo')).toBeVisible()
  await expect(page.getByText('adjunto-comentario.png')).toBeVisible()

  await page.getByLabel('Editar comentario').click()
  await page.locator('textarea[aria-label="Editar comentario"]').fill('Comentario editado')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('Comentario editado')).toBeVisible()

  await page.getByLabel('Eliminar comentario').click()
  const confirm = page.locator('.modal').last()
  await confirm.getByRole('button', { name: 'Eliminar comentario', exact: true }).click()
  await expect(confirm).toBeHidden()
  await expect(page.locator('.comment__text').filter({ hasText: 'Comentario editado' })).toHaveCount(0)
})


test('activa MFA y entra con el código de verificación', async ({ page, request }) => {
  const email = `mfa-e2e-${Date.now()}@example.com`
  const password = 'TumMfa2026!'
  const register = await request.post(`${API_URL}/auth/register`, {
    data: { name: 'MFA E2E', email, password },
  })
  expect(register.ok()).toBeTruthy()

  await login(page, email, password)
  await page.getByLabel('Seguridad de la cuenta').click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('button', { name: 'Activar MFA', exact: true }).click()
  const secret = await modal.locator('.security-panel__secret').innerText()
  await modal.getByLabel('Código para activar MFA').fill(totp(secret))
  await modal.getByRole('button', { name: 'Activar MFA', exact: true }).click()
  await expect(modal.getByText('Guarda estos códigos de recuperación')).toBeVisible()
  await modal.locator('.modal__foot .btn--secondary').click()

  await page.getByLabel('Cerrar sesión').click()
  await page.goto('/')
  await page.getByLabel('Correo').fill(email)
  await page.locator('input[aria-label="Contraseña"]').fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Verifica tu identidad' })).toBeVisible()
  await page.getByLabel('Código de verificación').fill(totp(secret))
  await page.getByRole('button', { name: 'Verificar', exact: true }).click()
  await page.waitForSelector('.app-main')
})

test('cierra la sesión en todas las pestañas', async ({ page }) => {
  await login(page)
  const other = await page.context().newPage()
  await other.goto('/')
  await expect(other.getByLabel('Correo')).toBeVisible()
  await login(other)
  await expect(other.locator('.app-main')).toBeVisible()

  await page.getByLabel('Cerrar sesión').click()
  await expect(other.getByLabel('Correo')).toBeVisible()
  await other.close()
})

test('renueva la sesión con el refresh token', async ({ page }) => {
  await login(page)
  await page.evaluate(() => sessionStorage.setItem('tum.token', 'token-expirado'))
  await page.reload()
  await page.waitForSelector('.app-main')
  await expect(page.locator('.topbar')).toContainText('Atlas')
})

test('recupera la contraseña desde el enlace de desarrollo', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '¿Olvidaste tu contraseña?' }).click()
  await page.getByLabel('Correo').fill(invitedEmail)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  const link = page.getByRole('link', { name: 'Abrir enlace de recuperación' })
  await expect(link).toBeVisible()
  const href = await link.getAttribute('href')
  await page.goto(href!)

  await page.getByLabel('Nueva contraseña').fill(newPassword)
  await page.getByLabel('Repetir contraseña').fill(newPassword)
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByText('La contraseña se actualizó correctamente.')).toBeVisible()
  await page.getByRole('button', { name: 'Volver a entrar' }).click()
  await page.getByLabel('Correo').fill(invitedEmail)
  await page.locator('input[aria-label="Contraseña"]').fill(newPassword)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.waitForSelector('.app-main')
  await expect(page.locator('.topbar')).toContainText('Atlas')
})

test('cambia la contraseña desde la cuenta', async ({ page }) => {
  const finalPassword = 'e2e2026-final'
  await login(page, invitedEmail, newPassword)
  await page.getByLabel('Cambiar contraseña').click()
  const modal = page.locator('.modal').last()
  await modal.getByLabel('Contraseña actual').fill(newPassword)
  await modal.getByLabel('Nueva contraseña', { exact: true }).fill(finalPassword)
  await modal.getByLabel('Repite la nueva contraseña', { exact: true }).fill(finalPassword)
  await modal.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(modal).toBeHidden()

  await page.getByLabel('Correo').fill(invitedEmail)
  await page.locator('input[aria-label="Contraseña"]').fill(finalPassword)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.waitForSelector('.app-main')
})


test('planifica una tarea en el Gantt', async ({ page }) => {
  const title = `E2E gantt ${Date.now()}`
  await login(page)
  await createTask(page, title)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.locator('.card').filter({ hasText: title }).click()
  const drawer = page.locator('.drawer')
  const start = new Date()
  start.setDate(start.getDate() + 1)
  const end = new Date()
  end.setDate(end.getDate() + 5)
  const iso = (date: Date) => date.toISOString().slice(0, 10)
  await drawer.getByLabel('Fecha de inicio').fill(iso(start))
  await drawer.getByLabel('Fecha de vencimiento').fill(iso(end))
  await page.waitForTimeout(500)
  await expect(page.locator('.history-row').filter({ hasText: 'Fecha de inicio' }).first()).toBeVisible()
  await drawer.getByLabel('Cerrar').click()
  await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  await expect(page.locator('.gantt')).toBeVisible()
  const bar = page.locator('.gantt__bar').filter({ hasText: title })
  await expect(bar).toBeVisible()
  await expect(bar.locator('.gantt__grip--start')).toHaveCSS('cursor', 'ew-resize')
  await expect(bar.locator('.gantt__grip--end')).toHaveCSS('cursor', 'ew-resize')
  await bar.scrollIntoViewIfNeeded()
  const box = await bar.boundingBox()
  if (!box) throw new Error('No se pudo medir la barra')
  await page.mouse.move(box.x + 3, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x - 58, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByText(/Inicio actualizado/)).toBeVisible()
  await bar.scrollIntoViewIfNeeded()
  const endBox = await bar.boundingBox()
  if (!endBox) throw new Error('No se pudo medir el borde derecho')
  await page.mouse.move(endBox.x + endBox.width - 3, endBox.y + endBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(endBox.x + endBox.width + 58, endBox.y + endBox.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByText(/Fin actualizado/)).toBeVisible()
  await bar.hover()
  await page.locator('.gantt__row').filter({ hasText: title }).locator('.gantt__duration').click()
  await page.getByLabel('Duración en días').fill('3')
  await page.getByRole('button', { name: 'Guardar', exact: true }).last().click()
  await expect(page.getByText(/Duración actualizada a 3 d/)).toBeVisible()
})


test('envía un mensaje y prepara una tarea desde el chat', async ({ page }) => {
  const text = `Mensaje E2E ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Chat', exact: true }).click()
  await page.getByRole('textbox', { name: 'Mensaje' }).fill(text)
  await page.getByRole('button', { name: 'Enviar mensaje' }).click()
  const message = page.locator('.chat__message').filter({ hasText: text })
  await expect(message).toBeVisible()
  await message.getByRole('button', { name: 'Convertir mensaje en tarea' }).click()
  await expect(page.locator('.modal').last().getByLabel('Título')).toHaveValue(text)
  await page.locator('.modal').last().locator('.modal__foot .btn--secondary').click()
})


test('crea un ticket y lo filtra por estado y prioridad', async ({ page }) => {
  const title = `Ticket E2E ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('textbox', { name: 'Asunto' }).fill(title)
  await modal.getByRole('textbox', { name: 'Descripción' }).fill('Ticket de prueba E2E')
  await modal.getByLabel('Prioridad inicial').click()
  await page.getByRole('option', { name: 'Urgente', exact: true }).click()
  await modal.getByRole('button', { name: 'Crear ticket' }).click()
  await expect(page.locator('.tickets__key')).toHaveText(/TCK-/)
  await expect(page.locator('.tickets__item').filter({ hasText: title })).toBeVisible()
  await page.getByLabel('Filtrar por prioridad').click()
  await page.getByRole('option', { name: 'Urgente', exact: true }).click()
  await expect(page.locator('.tickets__item').filter({ hasText: title })).toBeVisible()
  await page.getByLabel('Filtrar por estado').click()
  await page.getByRole('option', { name: 'Nuevo', exact: true }).click()
  await expect(page.locator('.tickets__item').filter({ hasText: title })).toBeVisible()
})

test('asigna un ticket y el responsable recibe un mensaje en el chat', async ({ page }) => {
  const title = `Ticket asignado ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('textbox', { name: 'Asunto' }).fill(title)
  await modal.getByRole('button', { name: 'Crear ticket' }).click()
  await page.getByLabel('Responsable del ticket').click()
  await page.getByRole('option', { name: /Ana Ortega/ }).click()
  await page.waitForTimeout(500)
  await login(page, ANA.email, ANA.password)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await expect(page.locator('.tickets__item').filter({ hasText: title })).toBeVisible()
  await page.getByRole('button', { name: 'Chat', exact: true }).click()
  const row = page.locator('.chat__person').filter({ hasText: 'Lucía Ferrer' })
  await row.click()
  await expect(page.getByText(new RegExp(title))).toBeVisible()
})

test('vincula un ticket con una tarea del proyecto', async ({ page }) => {
  const title = `Ticket vinculado ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('textbox', { name: 'Asunto' }).fill(title)
  await modal.getByRole('button', { name: 'Crear ticket' }).click()
  await page.getByLabel('Tarea vinculada').click()
  const issue = page.getByRole('option').filter({ hasText: /ATL-/ }).first()
  await issue.click()
  await page.waitForTimeout(500)
  await page.reload()
  await expect(page.getByText(/ATL-/).first()).toBeVisible()
})


test('adjunta un archivo en el chat', async ({ page }) => {
  const name = `e2e-chat-${Date.now()}.txt`
  await login(page)
  await page.getByRole('button', { name: 'Chat', exact: true }).click()
  await page.locator('.chat input[type=file]').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from('archivo de prueba') })
  await page.getByRole('textbox', { name: 'Mensaje' }).fill('Adjunto de prueba')
  await page.getByRole('button', { name: 'Enviar mensaje' }).click()
  await expect(page.locator('.chat__file').filter({ hasText: name })).toBeVisible()
})

test('reprograma una tarea arrastrando su barra en el Gantt', async ({ page, request }) => {
  const title = `E2E drag ${Date.now()}`
  await login(page)
  await createTask(page, title)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.locator('.card').filter({ hasText: title }).click()
  const drawer = page.locator('.drawer')
  const start = new Date(); start.setDate(start.getDate() + 1)
  const end = new Date(); end.setDate(end.getDate() + 5)
  const iso = (date: Date) => date.toISOString().slice(0, 10)
  await drawer.getByLabel('Fecha de inicio').fill(iso(start))
  await drawer.getByLabel('Fecha de vencimiento').fill(iso(end))
  await page.waitForTimeout(400)
  await drawer.getByLabel('Cerrar').click()
  await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  const bar = page.locator('.gantt__bar').filter({ hasText: title })
  await expect(bar).toBeVisible()
  await bar.scrollIntoViewIfNeeded()
  const box = await bar.boundingBox()
  if (!box) throw new Error('No se encontró la barra')
  const y = box.y + 11
  await page.mouse.move(box.x + box.width / 2, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 60, y, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByText(/Tarea movida/)).toBeVisible()

})

test('edita la descripción del sprint activo desde el Tablero', async ({ page }) => {
  const description = `Sprint E2E ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.getByRole('button', { name: 'Editar descripción del sprint' }).click()
  await page.getByLabel('Descripción del sprint').fill(description)
  await page.locator('.board-title-edit').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('.board-title')).toContainText(description)
  await page.reload()
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await expect(page.locator('.board-title')).toContainText(description)
  await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  await expect(page.locator('.gantt__group').filter({ hasText: description })).toBeVisible()
})


test('no muestra a otra persona un ticket sin asignar', async ({ page }) => {
  const title = `Ticket privado E2E ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('textbox', { name: 'Asunto' }).fill(title)
  await modal.getByRole('button', { name: 'Crear ticket' }).click()
  await login(page, ANA.email, ANA.password)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await expect(page.locator('.tickets__item').filter({ hasText: title })).toHaveCount(0)
})


test('busca tickets y guarda una vista', async ({ page }) => {
  const title = `Ticket búsqueda ${Date.now()}`
  const view = `Vista ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('textbox', { name: 'Asunto' }).fill(title)
  await modal.getByRole('button', { name: 'Crear ticket' }).click()
  await page.getByRole('textbox', { name: 'Buscar ticket' }).fill(title)
  await expect(page.locator('.tickets__item').filter({ hasText: title })).toBeVisible()
  await page.getByLabel('Nombre de la vista').fill(view)
  await page.getByRole('button', { name: 'Guardar vista' }).click()
  await expect(page.getByRole('button', { name: view, exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await expect(page.getByRole('button', { name: view, exact: true })).toBeVisible()
})


test('fusiona un ticket duplicado conservando comentarios', async ({ page }) => {
  const first = `Principal ${Date.now()}`
  const duplicate = `Duplicado ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  let modal = page.locator('.modal').last()
  await modal.getByRole('textbox', { name: 'Asunto' }).fill(first)
  await modal.getByRole('button', { name: 'Crear ticket' }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  modal = page.locator('.modal').last()
  await modal.getByRole('textbox', { name: 'Asunto' }).fill(duplicate)
  await modal.getByRole('button', { name: 'Crear ticket' }).click()
  await page.getByPlaceholder('Agregar comentario').fill('Comentario del duplicado')
  await page.getByRole('button', { name: 'Comentar', exact: true }).click()
  await expect(page.getByText('Comentario del duplicado')).toBeVisible()
  await page.getByRole('button', { name: 'Marcar duplicado' }).click()
  modal = page.locator('.modal').last()
  await modal.getByLabel('Ticket principal').click()
  await page.getByRole('option', { name: new RegExp(first) }).click()
  await modal.getByRole('button', { name: 'Fusionar ticket' }).click()
  await expect(page.locator('.tickets__detail-head h2')).toHaveText(first)
  await expect(page.getByText('Comentario del duplicado')).toBeVisible()
  await expect(page.locator('.tickets__duplicate-chip').first()).toBeVisible()
})


test('aplica acciones masivas a varios tickets', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  const stamp = Date.now()
  for (const title of [`Masivo A ${stamp}`, `Masivo B ${stamp}`]) {
    await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
    const modal = page.locator('.modal').last()
    await modal.getByRole('textbox', { name: 'Asunto' }).fill(title)
    await modal.getByRole('button', { name: 'Crear ticket' }).click()
  }
  await page.getByRole('textbox', { name: 'Buscar ticket' }).fill(String(stamp))
  await expect(page.locator('.tickets__item')).toHaveCount(2)
  await page.getByRole('button', { name: 'Seleccionar todos' }).click()
  await expect(page.getByText('2 seleccionados')).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar seleccionados' }).click()
  await expect(page.getByText(/2 tickets actualizados/)).toBeVisible({ timeout: 10000 })
})

test('crea y usa una respuesta rápida', async ({ page }) => {
  const template = `Plantilla ${Date.now()}`
  await login(page)
  await openTicketSection(page, 'Configuración')
  await page.getByLabel('Título de la respuesta').fill(template)
  await page.getByLabel('Texto de la respuesta').fill('Respondemos tu solicitud.')
  await page.getByRole('button', { name: 'Agregar plantilla' }).click()
  await expect(page.getByText(template)).toBeVisible()
  await openTicketSection(page, 'Bandeja')
  await page.waitForSelector('.tickets__composer')
  await page.getByRole('button', { name: 'Respuestas rápidas' }).click()
  const modal = page.locator('.modal').last()
  const row = modal.locator('.tickets__response', { hasText: template })
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: 'Usar', exact: true }).click()
  await expect(page.getByLabel('Comentario del ticket')).toHaveValue('Respondemos tu solicitud.')
})

test('administra categorías desde Configuración', async ({ page }) => {
  const name = `Categoría E2E ${Date.now()}`
  await login(page)
  await openTicketSection(page, 'Configuración')
  await page.getByLabel('Nueva categoría').fill(name)
  await page.getByRole('button', { name: 'Agregar', exact: true }).click()
  await expect(page.getByText(name)).toBeVisible()
  await page.getByRole('button', { name: `Eliminar categoría ${name}` }).click()
  await expect(page.getByText(name)).toHaveCount(0)
})


test('califica un ticket cerrado', async ({ page }) => {
  const title = `Satisfacción ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  await page.locator('.modal').last().getByRole('textbox', { name: 'Asunto' }).fill(title)
  await page.locator('.modal').last().getByRole('button', { name: 'Crear ticket' }).click()
  await page.getByLabel('Estado del ticket').click()
  await page.getByRole('option', { name: 'Cerrado', exact: true }).click()
  await page.getByRole('button', { name: '5 estrellas' }).click()
  await page.getByLabel('Comentario de satisfacción').fill('Excelente atención')
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByText('5/5')).toBeVisible()
})


test('abre el manual de usuario desde la barra lateral', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Manual de usuario' }).click()
  await expect(page.getByRole('heading', { name: 'Manual de usuario' })).toBeVisible()
  await expect(page.getByLabel('Buscar en el manual')).toBeVisible()
  await expect(page.getByText('1. Introducción')).toBeVisible()
  await expect(page.getByRole('link', { name: '3.10 Tickets', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '3.11 Informes', exact: true })).toBeVisible()
})


test('edita etiquetas, campos y consulta reportes de tickets', async ({ page }) => {
  const title = `Metadatos ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('textbox', { name: 'Asunto' }).fill(title)
  await modal.getByRole('button', { name: 'Crear ticket' }).click()
  await page.getByLabel('Etiquetas del ticket').fill('cliente, urgente')
  await page.getByLabel('Canal').fill('correo')
  await page.getByLabel('Canal').press('Tab')
  await page.waitForTimeout(400)
  await page.getByLabel('Prioridad del ticket').click()
  await page.getByRole('option', { name: 'Alta', exact: true }).click()
  await expect(page.getByText('cambió la prioridad a alta')).toBeVisible()
  await openTicketSection(page, 'Reportes')
  await page.waitForSelector('.ticket-report')
  await expect(page.getByText('Cumplimiento SLA')).toBeVisible()
  await expect(page.locator('.ticket-report').getByText('Satisfacción', { exact: true })).toBeVisible()
})

test('pausa el SLA de un ticket en espera', async ({ page }) => {
  const title = `SLA E2E ${Date.now()}`
  await login(page)
  await page.getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.getByRole('button', { name: 'Nuevo ticket', exact: true }).click()
  await page.locator('.modal').last().getByRole('textbox', { name: 'Asunto' }).fill(title)
  await page.locator('.modal').last().getByRole('button', { name: 'Crear ticket' }).click()
  await page.getByLabel('Estado del ticket').click()
  await page.getByRole('option', { name: 'En espera', exact: true }).click()
  await expect(page.getByText(/pausado/)).toBeVisible()
  await page.getByLabel('Estado del ticket').click()
  await page.getByRole('option', { name: 'En curso', exact: true }).click()
  await expect(page.getByText(/pausado/)).toHaveCount(0)
})

test('dibuja dependencias y detecta ciclos', async ({ page, request }) => {
  const loginResponse = await request.post(API_URL + '/auth/login', { data: ADMIN })
  const token = (await loginResponse.json()).token
  const headers = { Authorization: `Bearer ${token}` }
  const bootstrap = await (await request.get(API_URL + '/bootstrap', { headers })).json()
  const project = bootstrap.projects[0]
  const todo = project.statuses.find((status: { legacyStatus: string }) => status.legacyStatus === 'todo')
  const stamp = Date.now()
  const dates = { start: new Date(Date.now() + 86400000).toISOString().slice(0, 10), due: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10) }
  const create = async (title: string) => {
    const response = await request.post(API_URL + '/issues', { headers, data: { projectId: project.id, title, description: '', type: 'task', priority: 'medium', points: 1, status: 'todo', columnId: todo.id, startDate: dates.start, dueDate: dates.due } })
    expect(response.ok()).toBeTruthy()
    const data = await response.json()
    return data.data.issues.find((issue: { title: string }) => issue.title === title)
  }
  const first = await create(`Dependencia A ${stamp}`)
  const second = await create(`Dependencia B ${stamp}`)
  expect(first).toBeTruthy(); expect(second).toBeTruthy()
  const linked = await request.post(API_URL + `/issues/${first.id}/links`, { headers, data: { targetId: second.id, type: 'blocks' } })
  expect(linked.ok()).toBeTruthy()
  const cycle = await request.post(API_URL + `/issues/${second.id}/links`, { headers, data: { targetId: first.id, type: 'blocks' } })
  expect(cycle.status()).toBe(400)

  await login(page)
  await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  await expect(page.getByText(`Dependencia B ${stamp}`).first()).toBeVisible()
  await expect(page.locator('.gantt__deps .gantt__dep').first()).toBeVisible()
  await expect(page.locator('.gantt__bar--critical').first()).toBeVisible()
  await expect(page.locator('.gantt__blocked').first()).toBeVisible()
})


test('cambia el zoom y salta a una fecha del Gantt', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  await page.getByRole('button', { name: 'Semana', exact: true }).click()
  await expect(page.locator('.gantt--week')).toBeVisible()
  await page.getByRole('button', { name: 'Mes', exact: true }).click()
  await expect(page.locator('.gantt--month')).toBeVisible()
  await page.getByRole('button', { name: 'Trimestre', exact: true }).click()
  await expect(page.locator('.gantt--quarter')).toBeVisible()
  await page.getByLabel('Ir a fecha').fill('2026-12-25')
  await expect(page.locator('.gantt')).toBeVisible()
  await page.getByRole('button', { name: 'Hoy', exact: true }).click()
  await expect(page.getByLabel('Ir a fecha')).toHaveValue('')
})


test('filtra y oculta tareas en el Gantt', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  await page.getByLabel('Filtrar por estado').click()
  await page.getByRole('option', { name: 'Listo', exact: true }).click()
  await page.getByLabel('Ocultar completadas').check()
  await expect(page.getByLabel('Ocultar completadas')).toBeChecked()
  await page.getByLabel('Ancho de columnas temporales').click()
  await page.getByRole('option', { name: 'Ancho amplio', exact: true }).click()
  await expect(page.getByText('Sin tareas planificadas')).toBeVisible()
})


test('mantiene los meses y días visibles al desplazar el Gantt', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  const gantt = page.locator('.gantt')
  await gantt.evaluate((element) => { element.scrollTop = 500 })
  const ganttBox = await gantt.boundingBox()
  const monthsBox = await page.locator('.gantt__months').boundingBox()
  const daysBox = await page.locator('.gantt__days').boundingBox()
  if (!ganttBox || !monthsBox || !daysBox) throw new Error('No se pudo medir el Gantt')
  expect(Math.abs(monthsBox.y - ganttBox.y)).toBeLessThan(3)
  expect(Math.abs(daysBox.y - (ganttBox.y + 28))).toBeLessThan(3)
})


test('muestra la carga por persona y semana', async ({ page }) => {
  await login(page)
  await openPlanningSection(page, 'Carga')
  await expect(page.getByRole('heading', { name: 'Carga por persona y semana' })).toBeVisible()
  await expect(page.locator('.gantt__workload')).toBeVisible()
  await expect(page.locator('.gantt__workload-person').first()).toBeVisible()
  await expect(page.getByLabel('Capacidad semanal en puntos')).toHaveValue('20')
  await page.getByLabel('Capacidad semanal en puntos').fill('1')
  await expect(page.locator('.gantt__workload-warning')).toBeVisible()
  await expect(page.locator('.gantt__workload-cell--over').first()).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Comprometido' })).toBeVisible()
  await expect(page.locator('.gantt__workload-committed').last()).toContainText('pts')
  await expect(page.getByRole('columnheader', { name: 'Disponible' })).toBeVisible()
  await expect(page.locator('.gantt__workload-available').last()).toContainText('pts')
})


test('arrastra una tarea entre personas en swimlanes', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.getByLabel('Agrupar por swimlane').click()
  await page.getByRole('option', { name: 'Por responsable', exact: true }).click()
  const lanes = page.locator('.swimlane')
  await expect(lanes.nth(1)).toBeVisible()
  const source = lanes.nth(1).locator('.card').first()
  await expect(source).toBeVisible()
  await source.dragTo(lanes.nth(0).locator('.swimlane__head'))
  await expect(page.getByText(/Tarea asignada a/)).toBeVisible()
})


test('registra vacaciones y días no laborables', async ({ page }) => {
  await login(page)
  await openPlanningSection(page, 'Calendario')
  await expect(page.getByRole('heading', { name: 'Calendario del equipo' })).toBeVisible()
  const start = new Date()
  const end = new Date()
  end.setDate(end.getDate() + 1)
  const iso = (date: Date) => date.toISOString().slice(0, 10)
  const calendar = page.locator('.team-calendar')
  await calendar.getByLabel('Desde').fill(iso(start))
  await calendar.getByLabel('Hasta').fill(iso(end))
  await calendar.getByLabel('Nota opcional').fill(`Vacaciones E2E ${Date.now()}`)
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(page.getByText(/Vacaciones registradas/)).toBeVisible()
  await expect(page.locator('.team-calendar__item').first()).toBeVisible()
  await page.getByLabel('Tipo').selectOption('holiday')
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(page.getByText(/Día no laborable registrado/)).toBeVisible()
  await page.getByLabel('Vie').uncheck()
  await page.getByLabel('Horas laborables al día').fill('7.5')
  await page.getByRole('button', { name: 'Guardar semana', exact: true }).click()
  await expect(page.getByText(/Semana laboral actualizada/)).toBeVisible()
})


test('muestra cumplimiento, desviación y avance', async ({ page }) => {
  await login(page)
  await openPlanningSection(page, 'Cumplimiento')
  await expect(page.getByRole('heading', { name: 'Cumplimiento contra la línea base' })).toBeVisible()
  await expect(page.locator('.gantt__baseline-progress')).toContainText('%')
  await expect(page.locator('.gantt__baseline-state, .gantt__baseline-empty').first()).toBeVisible()
})


test('deshace y rehace el último movimiento de una tarea', async ({ page, request }) => {
  const title = `E2E undo ${Date.now()}`
  await login(page)
  await createTask(page, title)
  const loginResponse = await request.post(API_URL + '/auth/login', { data: ADMIN })
  const token = (await loginResponse.json()).token
  const headers = { Authorization: `Bearer ${token}` }
  const bootstrap = await (await request.get(API_URL + '/bootstrap', { headers })).json()
  const project = bootstrap.projects.find((item: { key: string }) => item.key === 'ATL') ?? bootstrap.projects[0]
  const issue = bootstrap.issues.find((item: { title: string }) => item.title === title)
  expect(issue).toBeTruthy()
  const progress = project.statuses.find((item: { legacyStatus: string }) => item.legacyStatus === 'progress')
  const moved = await request.post(API_URL + `/issues/${issue.id}/move`, { headers, data: { sprintId: issue.sprintId, status: 'progress', columnId: progress.id } })
  expect(moved.ok()).toBeTruthy()
  await page.reload()
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.locator('.card').filter({ hasText: title }).click()
  const drawer = page.locator('.drawer')
  await expect(drawer).toBeVisible()
  await drawer.getByRole('button', { name: 'Deshacer', exact: true }).click()
  await expect(page.locator('.toast').filter({ hasText: 'Movimiento deshecho' })).toBeVisible()
  await drawer.getByRole('button', { name: 'Rehacer', exact: true }).click()
  await expect(page.locator('.toast').filter({ hasText: 'Movimiento rehecho' })).toBeVisible()
})


test('programa desde hoy y compacta el plan', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Planificación', exact: true }).click()
  await expect(page.getByRole('button', { name: /Sin fechas \(/ })).toBeVisible()
  await page.getByRole('button', { name: 'Programar desde hoy', exact: true }).click()
  await expect(page.locator('.toast').filter({ hasText: 'programadas desde hoy' })).toBeVisible()
  await page.getByRole('button', { name: 'Compactar plan', exact: true }).click()
  await expect(page.locator('.toast').filter({ hasText: 'Plan compactado' })).toBeVisible()
})

test('adapta el resumen a un proyecto Kanban', async ({ page, request }) => {
  const loginResponse = await request.post(API_URL + '/auth/login', { data: ADMIN })
  const token = (await loginResponse.json()).token
  const headers = { Authorization: `Bearer ${token}` }
  const bootstrap = await (await request.get(API_URL + '/bootstrap', { headers })).json()
  const suffix = String(Date.now()).slice(-6)
  const name = `Kanban E2E ${suffix}`
  const created = await request.post(API_URL + '/projects', {
    headers,
    data: {
      key: `K${suffix}`,
      name,
      description: '',
      leadId: bootstrap.user.id,
      boardType: 'kanban',
    },
  })
  expect(created.ok()).toBeTruthy()
  await login(page)
  await page.locator('.project-row').filter({ hasText: name }).click()
  await expect(page.locator('.topbar')).toContainText(name)
  const panel = page.locator('.sprint-panel')
  await expect(panel).toContainText('Kanban')
  await expect(panel).toContainText('Flujo continuo')
  await expect(panel).not.toContainText('Sin sprint activo')
  await expect(page.getByText('No hay trabajo abierto en el flujo Kanban.')).toBeVisible()
  await page.locator('.project-row').filter({ hasText: 'Atlas' }).click()
  await expect(page.locator('.topbar')).toContainText('Atlas')
})

test('exporta el Gantt a PNG, PDF y CSV', async ({ page }) => {
  await login(page)
  await openPlanningSection(page, 'Gantt')
  await page.waitForSelector('.gantt')
  await page.getByRole('button', { name: 'Exportar y compartir', exact: true }).click()
  const modal = page.locator('.modal').last()
  await expect(modal.getByRole('heading', { name: 'Exportar y compartir' })).toBeVisible()

  const csvDownloadPromise = page.waitForEvent('download')
  await modal.getByRole('button', { name: /CSV/ }).click()
  const csvDownload = await csvDownloadPromise
  expect(csvDownload.suggestedFilename()).toMatch(/^gantt-atl-\d{4}-\d{2}-\d{2}\.csv$/)
  const csv = await readFile(await csvDownload.path(), 'utf8')
  expect(csv).toContain('key,title,type,status,priority,assignee,points,start_date,due_date,duration_days,sprint')
  expect(csv).toContain('ATL-')
  expect(csv).toMatch(/"\d{4}-\d{2}-\d{2}"/)
  await expect(page.locator('.toast').filter({ hasText: 'Descarga preparada' })).toBeVisible()

  const pngDownloadPromise = page.waitForEvent('download', { timeout: 30000 })
  await modal.getByRole('button', { name: /PNG/ }).click()
  const pngDownload = await pngDownloadPromise
  expect(pngDownload.suggestedFilename()).toMatch(/^gantt-atl-\d{4}-\d{2}-\d{2}\.png$/)
  const png = await readFile(await pngDownload.path())
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect(png.length).toBeGreaterThan(20000)

  const pdfDownloadPromise = page.waitForEvent('download', { timeout: 60000 })
  await modal.getByRole('button', { name: /PDF/ }).click()
  const pdfDownload = await pdfDownloadPromise
  expect(pdfDownload.suggestedFilename()).toMatch(/^gantt-atl-\d{4}-\d{2}-\d{2}\.pdf$/)
  const pdf = await readFile(await pdfDownload.path())
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  expect(pdf.length).toBeGreaterThan(10000)
})

test('crea un enlace público de solo lectura y lo revoca', async ({ page, browser }) => {
  await login(page)
  await openPlanningSection(page, 'Gantt')
  await page.waitForSelector('.gantt')
  await page.getByRole('button', { name: 'Exportar y compartir', exact: true }).click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('button', { name: 'Crear enlace', exact: true }).click()
  const linkInput = modal.getByLabel('Enlace de solo lectura')
  await expect(linkInput).toBeVisible()
  const link = await linkInput.inputValue()
  expect(link).toContain('#/compartir/')

  const sharedContext = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const shared = await sharedContext.newPage()
  await shared.goto(link)
  await shared.waitForSelector('.gantt-report')
  await expect(shared.getByRole('heading', { name: 'Atlas', exact: true })).toBeVisible()
  await expect(shared.locator('.sidebar')).toHaveCount(0)
  await expect(shared.getByRole('button', { name: 'Imprimir', exact: true })).toBeVisible()
  await expect(shared.locator('.gantt-report__bar').first()).toBeVisible()
  const sharedText = await shared.locator('.gantt-report').innerText()
  expect(sharedText).not.toContain('Ana Ortega')
  expect(sharedText).not.toContain('Lucía Ferrer')
  expect(sharedText).not.toContain('@')

  await shared.goto(link.replace(/#\/compartir\/.+$/, '#/compartir/enlace-que-no-existe'))
  await expect(shared.getByRole('heading', { name: 'Este enlace no está disponible' })).toBeVisible()
  await sharedContext.close()

  await modal.getByRole('button', { name: 'Revocar enlace', exact: true }).click()
  await expect(modal.getByLabel('Enlace de solo lectura')).toHaveCount(0)
  await expect(modal.getByRole('button', { name: 'Crear enlace', exact: true })).toBeVisible()
  const revokedContext = await browser.newContext()
  const revoked = await revokedContext.newPage()
  await revoked.goto(link)
  await expect(revoked.getByRole('heading', { name: 'Este enlace no está disponible' })).toBeVisible()
  await revokedContext.close()
})

test('abre una vista imprimible del Gantt', async ({ page }) => {
  await login(page)
  await openPlanningSection(page, 'Gantt')
  await page.waitForSelector('.gantt')
  await page.getByRole('button', { name: 'Exportar y compartir', exact: true }).click()
  const modal = page.locator('.modal').last()
  await modal.getByRole('button', { name: 'Abrir vista imprimible', exact: true }).click()
  await expect(page).toHaveURL(/#\/planificacion\/imprimible$/)
  await page.waitForSelector('.gantt-report')
  await expect(page.getByRole('heading', { name: 'Atlas', exact: true })).toBeVisible()
  await expect(page.locator('.gantt-report__bar').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Imprimir o guardar PDF', exact: true })).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.sidebar')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Volver al Gantt', exact: true }).click()
  await expect(page).toHaveURL(/#\/planificacion$/)
  await expect(page.locator('.gantt')).toBeVisible()
})

test('muestra indicadores visuales de riesgo en las vistas de trabajo', async ({ page, request }) => {
  const loginResponse = await request.post(API_URL + '/auth/login', { data: ADMIN })
  const token = (await loginResponse.json()).token
  const headers = { Authorization: `Bearer ${token}` }
  const bootstrap = await (await request.get(API_URL + '/bootstrap', { headers })).json()
  const suffix = String(Date.now()).slice(-6)
  const projectName = `Indicadores E2E ${suffix}`
  const createdProject = await request.post(API_URL + '/projects', {
    headers,
    data: {
      key: `I${suffix}`,
      name: projectName,
      description: '',
      leadId: bootstrap.user.id,
      boardType: 'kanban',
    },
  })
  expect(createdProject.ok()).toBeTruthy()
  const state = await createdProject.json()
  const project = state.projects.find((item: { name: string }) => item.name === projectName)
  expect(project).toBeTruthy()
  const todo = project.statuses.find((status: { legacyStatus: string }) => status.legacyStatus === 'todo') ?? project.statuses[0]
  const adminId = state.user.id
  const localIso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const iso = (offset: number) => {
    const date = new Date()
    date.setDate(date.getDate() + offset)
    return localIso(date)
  }
  const overloadStart = new Date()
  overloadStart.setDate(overloadStart.getDate() + 14)
  overloadStart.setDate(overloadStart.getDate() - ((overloadStart.getDay() + 6) % 7))
  const overloadFrom = localIso(overloadStart)
  const overloadTo = localIso(new Date(overloadStart.getFullYear(), overloadStart.getMonth(), overloadStart.getDate() + 2))
  const create = async (title: string, extra: Record<string, unknown> = {}) => {
    const response = await request.post(API_URL + '/issues', {
      headers,
      data: {
        projectId: project.id,
        title,
        description: '',
        type: 'task',
        priority: 'medium',
        points: 1,
        status: 'todo',
        columnId: todo.id,
        sprintId: null,
        startDate: null,
        dueDate: null,
        ...extra,
      },
    })
    expect(response.ok()).toBeTruthy()
    const data = await response.json()
    return data.data.issues.find((issue: { title: string }) => issue.title === title)
  }

  const overdueTitle = `E2E vencida ${suffix}`
  const unassignedTitle = `E2E sin responsable ${suffix}`
  const undatedTitle = `E2E sin fechas ${suffix}`
  const blockerTitle = `E2E bloqueo ${suffix}`
  const blockedTitle = `E2E bloqueada ${suffix}`
  const overloadTitle = `E2E sobrecarga ${suffix}`
  await create(overdueTitle, { assigneeId: adminId, priority: 'urgent', startDate: iso(-5), dueDate: iso(-4) })
  await create(unassignedTitle, { startDate: iso(20), dueDate: iso(21) })
  await create(undatedTitle, { assigneeId: adminId, priority: 'high' })
  const blocker = await create(blockerTitle, { assigneeId: adminId, startDate: iso(10), dueDate: iso(12) })
  const blocked = await create(blockedTitle, { assigneeId: adminId, priority: 'urgent', startDate: iso(8), dueDate: iso(11) })
  const linked = await request.post(API_URL + `/issues/${blocker.id}/links`, {
    headers,
    data: { targetId: blocked.id, type: 'blocks' },
  })
  expect(linked.ok()).toBeTruthy()
  for (let index = 0; index < 3; index += 1) {
    await create(`${overloadTitle} ${index}`, {
      assigneeId: adminId,
      priority: 'high',
      points: 8,
      startDate: overloadFrom,
      dueDate: overloadTo,
    })
  }

  await login(page)
  const selectProject = async (name: string) => {
    const row = page.locator('.project-row').filter({ hasText: name })
    await row.scrollIntoViewIfNeeded()
    await row.evaluate((element) => (element as HTMLElement).click())
  }
  await selectProject(projectName)
  await page.getByRole('button', { name: 'Tablero', exact: true }).click()
  await page.waitForSelector('.card')
  const card = (title: string) => page.locator('.card').filter({ hasText: title })
  await expect(card(overdueTitle).locator('.issue-signal--overdue')).toContainText('Vencida')
  await expect(card(unassignedTitle).locator('.issue-signal--unassigned')).toContainText('Sin responsable')
  await expect(card(undatedTitle).locator('.issue-signal--undated')).toContainText('Sin fechas')
  await expect(card(blockedTitle).locator('.issue-signal--blocked')).toContainText('Bloqueada')
  await expect(card(blockedTitle).locator('.issue-signal--dependency')).toContainText('Dependencia incumplida')
  await expect(card(`${overloadTitle} 0`).locator('.issue-signal--overload')).toContainText('Sobrecarga')

  await card(blockedTitle).click()
  const drawer = page.locator('.drawer')
  await expect(drawer.locator('.blocked-banner')).toContainText(blocker.key)
  await expect(drawer.locator('.issue-signal-detail--dependency')).toContainText(blocker.key)
  await drawer.getByLabel('Cerrar').click()

  await page.getByRole('button', { name: 'Backlog', exact: true }).click()
  await page.waitForSelector('.backlog-row')
  const backlogRow = (title: string) => page.locator('.backlog-row').filter({ hasText: title })
  await expect(backlogRow(overdueTitle).locator('.issue-signal--overdue')).toBeVisible()
  await expect(backlogRow(blockedTitle).locator('.issue-signal--blocked')).toBeVisible()
  await expect(backlogRow(blockedTitle).locator('.issue-signal--dependency')).toBeVisible()

  await openPlanningSection(page, 'Gantt')
  await expect(page.locator('.gantt')).toBeVisible()
  const ganttLabel = (title: string) => page.locator('.gantt__task-label').filter({ hasText: title })
  await expect(ganttLabel(overdueTitle).locator('.issue-signal--overdue')).toBeVisible()
  await expect(ganttLabel(blockedTitle).locator('.gantt__blocked')).toBeVisible()
  await expect(ganttLabel(blockedTitle).locator('.gantt__overlap')).toContainText('Dependencia')
  await expect(ganttLabel(`${overloadTitle} 0`).locator('.issue-signal--overload')).toBeVisible()

  await page.getByRole('button', { name: 'Resumen', exact: true }).click()
  await page.waitForSelector('.overview-widgets')
  await expect(page.locator('.work-row').filter({ hasText: overdueTitle }).locator('.issue-signal--overdue')).toBeVisible()
  await expect(page.locator('.work-row').filter({ hasText: blockedTitle }).locator('.issue-signal--blocked')).toBeVisible()

  await selectProject('Atlas')
  await expect(page.locator('.topbar')).toContainText('Atlas')
})
