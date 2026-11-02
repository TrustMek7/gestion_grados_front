import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const base = (process.env.QA_API_URL || 'http://localhost:8080/api/v1').replace(/\/$/, '')
const results = []
async function check(name, path, token, expected) {
  const response = await fetch(`${base}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(10000) })
  results.push({ name, expected, actual: response.status, passed: response.status === expected })
  if (expected === 200 && response.ok) {
    const profile = await response.json()
    const passed = profile.active === true && profile.role === 'ADMIN_GT' && /^[^\s@]+@unsa\.edu\.pe$/i.test(profile.email || '')
    results.push({ name: 'Perfil institucional activo ADMIN_GT', passed })
  }
}
await check('Sin token en /auth/me', '/auth/me', null, 401)
await check('Token malformado en /auth/me', '/auth/me', 'token-invalido-de-prueba', 401)
await check('Sin token en /dashboard', '/dashboard', null, 401)
await check('Sin token en /catalogs/schools', '/catalogs/schools', null, 401)
await check('Sin token en /resolutions', '/resolutions', null, 401)
await check('Sin token en /expedients/search', '/expedients/search', null, 401)
if (process.argv.includes('--session')) {
  const auth = JSON.parse(await readFile(process.env.QA_AUTH_FILE || resolve('.auth/qa-session.json'), 'utf8'))
  await check('Sesión real autorizada', '/auth/me', auth.token, 200)
}
await mkdir(resolve('.cache/qa'), { recursive: true })
await writeFile(resolve('.cache/qa/auth-api-report.json'), JSON.stringify(results,null,2))
console.log(JSON.stringify(results,null,2))
console.log('Reporte: .cache/qa/auth-api-report.json. El backend main desde 11f1b03 exige autenticación también en dev.')
if (results.some((result) => !result.passed)) process.exitCode = 1
