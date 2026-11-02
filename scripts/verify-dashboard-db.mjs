import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
if (args.some((arg) => !['--ui', '--session'].includes(arg) && !arg.startsWith('--year=') && !arg.startsWith('--school-id='))) throw new Error('Opciones válidas: --year=AAAA --school-id=ID --session --ui')
const year = args.find((arg) => arg.startsWith('--year='))?.split('=')[1]
const school = args.find((arg) => arg.startsWith('--school-id='))?.split('=')[1]
if (year && (!/^[1-9][0-9]{3}$/.test(year) || Number(year) < 1900)) throw new Error('--year debe ser un año de cuatro dígitos a partir de 1900.')
if (school && (!/^[1-9][0-9]*$/.test(school) || !Number.isSafeInteger(Number(school)))) throw new Error('--school-id debe ser un entero positivo.')
const withUI = args.includes('--ui')
let auth
if (withUI || args.includes('--session')) auth = JSON.parse(await readFile(process.env.QA_AUTH_FILE || resolve('.auth/qa-session.json'), 'utf8'))
const token = process.env.QA_API_TOKEN || auth?.token
const base = (process.env.QA_API_URL || 'http://localhost:8080/api/v1').replace(/\/$/, '')
const query = new URLSearchParams()
if (year) query.set('year', year)
if (school) query.set('schoolId', school)
const response = await fetch(`${base}/dashboard?${query}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(10000) })
if (!response.ok) throw new Error(`API HTTP ${response.status}. Usa una sesión vigente mediante --session, --ui o QA_API_TOKEN.`)
const actual = await response.json()

// Fixed schema identifiers; only validated integers enter the SQL predicates.
const sql = `
BEGIN TRANSACTION READ ONLY;
WITH filtered AS (
 SELECT e.id, e.updated_at, coalesce(s.name,'') AS status_name,
        translate(lower(trim(coalesce(s.name,''))), 'áéíóúü', 'aeiouu') AS status_key,
        d.defense_date, translate(lower(trim(coalesce(d.result,''))), 'áéíóúü', 'aeiouu') AS result,
        (CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date AS cutoff
 FROM expedients e JOIN graduates g ON g.id=e.graduate_id
 LEFT JOIN expedient_statuses s ON s.id=e.status_id
 LEFT JOIN defenses d ON d.expedient_id=e.id
 WHERE ${year ? `extract(year from e.start_date)=${year}` : 'TRUE'}
   AND ${school ? `g.school_id=${school}` : 'TRUE'}
), counts AS (
 SELECT count(*)::int AS total,
 count(*) FILTER (WHERE status_key IN ('registrado','en tramite','observado'))::int AS active,
 count(*) FILTER (WHERE status_key LIKE '%observ%')::int AS observed,
 count(*) FILTER (WHERE defense_date<=cutoff AND result NOT IN ('','pendiente'))::int AS defended
 FROM filtered
), distribution AS (
 SELECT coalesce(jsonb_object_agg(status_name,n),'{}'::jsonb) AS value
 FROM (SELECT status_name,count(*)::int n FROM filtered GROUP BY status_name) s
)
SELECT jsonb_build_object(
 'asOfDate',(CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')::date,
 'total',c.total,'active',c.active,'observed',c.observed,'defended',c.defended,
 'statusDistribution',d.value,
 'upcomingIds',coalesce((SELECT jsonb_agg(id ORDER BY defense_date,id) FROM
   (SELECT id,defense_date FROM filtered WHERE defense_date>=cutoff AND result IN ('','pendiente') ORDER BY defense_date,id LIMIT 5) x),'[]'::jsonb),
 'recentIds',coalesce((SELECT jsonb_agg(id ORDER BY updated_at DESC NULLS LAST,id DESC) FROM
   (SELECT id,updated_at FROM filtered ORDER BY updated_at DESC NULLS LAST,id DESC LIMIT 8) x),'[]'::jsonb)
) FROM counts c CROSS JOIN distribution d;
COMMIT;
`
const raw = execFileSync('docker', ['exec', '-i', process.env.QA_DB_CONTAINER || 'grado-db', 'psql', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-U', process.env.QA_DB_USER || 'root', '-d', process.env.QA_DB_NAME || 'grades_management'], { input: sql, encoding: 'utf8', stdio: ['pipe','pipe','pipe'] })
const expected = JSON.parse(raw.trim())
const errors = []
for (const key of ['total', 'active', 'observed', 'defended']) if (expected[key] !== actual[key]) errors.push(`${key}: SQL=${expected[key]}, API=${actual[key]}`)
const normalized = (object) => JSON.stringify(Object.entries(object || {}).sort(([a],[b]) => a.localeCompare(b)))
if (normalized(expected.statusDistribution) !== normalized(actual.statusDistribution)) errors.push('statusDistribution difiere entre SQL y API.')
for (const [field, expectedKey] of [['upcomingDefenses','upcomingIds'], ['recentExpedients','recentIds']]) {
  if (JSON.stringify((actual[field] || []).map((row) => row.id)) !== JSON.stringify(expected[expectedKey])) errors.push(`${field}: contenido u orden diferente al SQL de referencia.`)
}
if (actual.asOfDate !== expected.asOfDate) errors.push('asOfDate falta o no coincide con America/Lima en la BD.')
if (actual.timeZone !== 'America/Lima') errors.push('timeZone debe ser America/Lima.')
let ui = 'No ejecutada: usa --ui después de npm run qa:login.'
if (withUI) {
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' })
  try {
    const context = await browser.newContext()
    await context.addInitScript(({ token, session }) => {
      sessionStorage.setItem('unsa.auth-token', token)
      if (session) sessionStorage.setItem('unsa.mock-session', session)
      sessionStorage.setItem('unsa.e2e-backend','1')
    }, auth)
    const page = await context.newPage()
    await page.goto(`${process.env.QA_FRONTEND_URL || 'http://localhost:5173'}/inicio`)
    const stats = page.getByRole('region', { name: 'Indicadores de expedientes' }).locator('dd')
    await stats.first().waitFor()
    await page.getByLabel('Año de ingreso', { exact: true }).fill(year || '')
    if (school) await page.getByLabel('Escuela profesional', { exact: true }).selectOption(school)
    const { expect } = await import('@playwright/test')
    await expect(stats).toHaveText(['total','active','observed','defended'].map((key) => String(actual[key])))
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.evaluate(() => window.scrollTo(0,0))
    await mkdir(resolve('.cache/qa'), { recursive: true })
    await page.screenshot({ path: resolve('.cache/qa/dashboard-live.png'), fullPage: true })
    ui = 'Conforme: tarjetas del dashboard coinciden con la API.'
  } catch (error) { ui = 'Falló comparación con interfaz.'; errors.push(error.message.split('\n')[0]) }
  finally { await browser.close() }
}
const report = { checkedAt: new Date().toISOString(), filters: { year: year || null, schoolId: school || null }, expected, actual: { total:actual.total,active:actual.active,observed:actual.observed,defended:actual.defended,statusDistribution:actual.statusDistribution,asOfDate:actual.asOfDate,timeZone:actual.timeZone,upcomingIds:(actual.upcomingDefenses || []).map((row) => row.id),recentIds:(actual.recentExpedients || []).map((row) => row.id) }, ui, errors }
await mkdir(resolve('.cache/qa'), { recursive: true })
await writeFile(resolve('.cache/qa/dashboard-db-report.json'), JSON.stringify(report,null,2))
console.log(JSON.stringify({ expected, api: report.actual, ui, errors, report: '.cache/qa/dashboard-db-report.json' },null,2))
if (errors.length) process.exitCode = 1
