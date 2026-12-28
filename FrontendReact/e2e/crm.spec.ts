import { expect, test, type Page } from '@playwright/test'

const ADMIN = {
  email: process.env.TUM_E2E_ADMIN_EMAIL ?? 'lucia@estudionorte.mx',
  password: process.env.TUM_E2E_ADMIN_PASSWORD ?? 'tum2026',
}
const ANA = {
  email: process.env.TUM_E2E_ANA_EMAIL ?? 'ana@estudionorte.mx',
  password: process.env.TUM_E2E_ANA_PASSWORD ?? 'tum2026',
}

test.describe.configure({ mode: 'serial' })
test.setTimeout(120_000)

async function login(page: Page, email = ADMIN.email, password = ADMIN.password) {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  await page.goto('/')
  await page.getByLabel('Correo').fill(email)
  await page.locator('input[type="password"]').fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.waitForSelector('.app-main')
}

async function openCrm(page: Page) {
  await openSection(page, 'Embudo')
  await page.waitForSelector('.crm-activation, .crm-page')
  if (await page.locator('.crm-activation').isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Activar CRM' }).click()
  }
  await page.waitForSelector('.crm-page-head')
}

async function openSection(page: Page, label: 'Embudo' | 'Cuentas' | 'Contactos' | 'Leads') {
  if (!(await page.locator('#crm-subnav').isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'CRM', exact: true }).click()
  }
  await page.locator('#crm-subnav').getByRole('button', { name: label, exact: true }).click()
}

async function waitForModalToClose(page: Page) {
  await expect(page.locator('.modal')).toHaveCount(0)
}

test('crea un cliente, convierte un lead y gana una oportunidad con proyecto', async ({ page }) => {
  const stamp = Date.now()
  const accountName = `Estudio E2E ${stamp}`
  const contactEmail = `contacto.${stamp}@estudio.test`
  const opportunityName = `Rediseño E2E ${stamp}`
  const leadName = `Lead E2E ${stamp}`
  const leadCompany = `Clínica E2E ${stamp}`

  await login(page)
  await openCrm(page)
  await openSection(page, 'Cuentas')

  // Cuenta
  await page.locator('.crm-page-head .btn--primary').click()
  let modal = page.locator('.modal').last()
  await modal.getByLabel('Nombre').fill(accountName)
  await modal.getByLabel('Sitio web').fill('https://estudio.test')
  await modal.getByLabel('Industria').fill('Arquitectura')
  await modal.getByLabel('Teléfono').fill('55 1234 5678')
  await modal.getByLabel('Descripción').fill('Cuenta creada por la prueba E2E del CRM.')
  await modal.getByRole('button', { name: 'Guardar cuenta' }).click()
  await waitForModalToClose(page)
  await expect(page.locator('.crm-detail h2')).toHaveText(accountName)

  // Contacto
  await page.locator('.crm-detail__actions').getByRole('button', { name: 'Contacto' }).click()
  modal = page.locator('.modal').last()
  await modal.getByLabel('Nombre').fill('Marta Rivera')
  await modal.getByLabel('Correo').fill(contactEmail)
  await modal.getByLabel('Teléfono').fill('55 8765 4321')
  await modal.getByLabel('Puesto').fill('Dirección de operaciones')
  await modal.getByLabel('Notas').fill('Contacto principal de la prueba.')
  await modal.getByRole('button', { name: 'Guardar contacto' }).click()
  await waitForModalToClose(page)
  await expect(page.locator('.crm-contact-row')).toContainText('Marta Rivera')

  // Oportunidad
  await page.locator('.crm-detail__actions').getByRole('button', { name: 'Oportunidad' }).click()
  modal = page.locator('.modal').last()
  await modal.getByLabel('Nombre').fill(opportunityName)
  await modal.getByLabel('Importe').fill('25000')
  await modal.getByLabel('Cierre esperado').fill('2027-02-15')
  await modal.getByLabel('Origen').fill('Referido')
  await modal.getByLabel('Descripción').fill('Propuesta integral de rediseño.')
  await modal.getByRole('button', { name: 'Guardar oportunidad' }).click()
  await waitForModalToClose(page)
  await expect(page.locator('.crm-opportunity-row')).toContainText(opportunityName)

  // Actividad y nota en la ficha
  await page.locator('.crm-timeline-actions').getByRole('button', { name: 'Actividad' }).click()
  modal = page.locator('.modal').last()
  await modal.getByLabel('Asunto').fill('Llamada de descubrimiento E2E')
  await modal.getByLabel('Descripción').fill('Se revisaron alcances, tiempos y presupuesto.')
  await modal.getByRole('button', { name: 'Guardar actividad' }).click()
  await waitForModalToClose(page)
  await expect(page.locator('.crm-timeline')).toContainText('Llamada de descubrimiento E2E')

  await page.locator('.crm-timeline-actions').getByRole('button', { name: 'Nota' }).click()
  modal = page.locator('.modal').last()
  await modal.locator('textarea').fill('Prefieren una propuesta por fases.')
  await modal.getByRole('button', { name: 'Guardar nota' }).click()
  await waitForModalToClose(page)
  await expect(page.locator('.crm-timeline')).toContainText('Prefieren una propuesta por fases.')

  // Directorio global de contactos
  await openSection(page, 'Contactos')
  await expect(page.locator('.crm-contacts__table')).toContainText('Marta Rivera')
  await expect(page.locator('.crm-contacts__table')).toContainText(contactEmail)
  await page.getByLabel('Buscar contactos').fill(contactEmail)
  await expect(page.locator('.crm-contacts__table tr', { hasText: 'Marta Rivera' })).toBeVisible()
  await page.getByLabel('Filtrar contactos por empresa').selectOption({ label: accountName })
  await expect(page.locator('.crm-contacts__table')).toContainText(accountName)
  await page.getByLabel('Buscar contactos').fill('')

  // Lead y conversión
  await openSection(page, 'Leads')
  await page.locator('.crm-page-head .btn--primary').click()
  modal = page.locator('.modal').last()
  await modal.getByLabel('Nombre').fill(leadName)
  await modal.getByLabel('Empresa').fill(leadCompany)
  await modal.getByLabel('Origen').fill('Evento')
  await modal.getByLabel('Correo').fill(`lead.${stamp}@clinica.test`)
  await modal.getByLabel('Teléfono').fill('55 2468 1357')
  await modal.getByLabel('Notas').fill('Busca una nueva sede.')
  await modal.getByRole('button', { name: 'Guardar lead' }).click()
  await waitForModalToClose(page)
  const leadRow = page.locator('.crm-leads__table tr', { hasText: leadName })
  await expect(leadRow).toBeVisible()
  await leadRow.getByRole('button', { name: 'Convertir' }).click()
  modal = page.locator('.modal').last()
  await modal.getByLabel('Importe estimado').fill('18000')
  await modal.getByLabel('Cierre esperado').fill('2027-03-01')
  await modal.getByRole('button', { name: 'Convertir lead' }).click()
  await waitForModalToClose(page)
  await expect(page.locator('.crm-detail h2')).toHaveText(leadCompany)
  await expect(page.locator('.crm-opportunity-row')).toContainText(`${leadCompany} · Oportunidad`)

  // Embudo: la oportunidad avanza y al ganarse se crea un proyecto vinculado.
  await openSection(page, 'Embudo')
  await expect(page.locator('.crm-pipeline')).toBeVisible()
  const card = page.locator('.crm-card', { hasText: opportunityName })
  await card.locator('select').selectOption('calificado')
  await expect(page.getByText('Oportunidad movida a Calificado')).toBeVisible()
  await expect(card.locator('select')).toHaveValue('calificado')
  await card.locator('select').selectOption('ganada')
  await expect(page.getByText('Oportunidad ganada · proyecto creado')).toBeVisible()
  await page.waitForTimeout(500)

  await openSection(page, 'Cuentas')
  await page.locator('.crm-account-row', { hasText: accountName }).click()
  await expect(page.locator('.crm-detail h2')).toHaveText(accountName)
  await expect(page.getByText('Proyectos vinculados')).toBeVisible()
  await expect(page.locator('.crm-project-row')).toContainText(opportunityName)
})

test('los roles CRM controlan el acceso de solo lectura', async ({ page, browser }) => {
  await login(page)
  await openCrm(page)

  await page.locator('.crm-page-head').getByRole('button', { name: 'Accesos' }).click()
  let modal = page.locator('.modal').last()
  const roleSelect = modal.getByLabel('Rol CRM de Ana Ortega')
  await roleSelect.selectOption('lector')
  await expect(page.getByText('Rol CRM actualizado')).toBeVisible()
  await modal.locator('.modal__foot').getByRole('button', { name: 'Cerrar' }).click()

  const context = await browser.newContext()
  const anaPage = await context.newPage()
  await login(anaPage, ANA.email, ANA.password)
  await expect(anaPage.getByRole('button', { name: 'CRM', exact: true })).toBeVisible()
  await openSection(anaPage, 'Embudo')
  await anaPage.waitForSelector('.crm-page-head')
  await expect(anaPage.locator('.crm-page-head .btn--primary')).toHaveCount(0)
  await openSection(anaPage, 'Cuentas')
  await expect(anaPage.locator('.crm-detail__actions')).toHaveCount(0)
  await expect(anaPage.locator('.crm-timeline-actions')).toHaveCount(0)
  await openSection(anaPage, 'Contactos')
  await expect(anaPage.getByLabel('Buscar contactos')).toBeVisible()
  await expect(anaPage.locator('.crm-page-head .btn--primary')).toHaveCount(0)

  await context.close()

  // Dejar a Ana sin acceso CRM al terminar para no alterar otras pruebas.
  await page.locator('.crm-page-head').getByRole('button', { name: 'Accesos' }).click()
  modal = page.locator('.modal').last()
  await modal.getByLabel('Rol CRM de Ana Ortega').selectOption('ninguno')
  await expect(page.getByText('Rol CRM actualizado')).toBeVisible()
  await modal.locator('.modal__foot').getByRole('button', { name: 'Cerrar' }).click()
})
