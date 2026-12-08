import { expect, test } from '@playwright/test'
import { validateExpedientForm } from '../src/features/expedientes/form-validation'

const base = {
  number: 'QA-CP01-02-2026-03', startDate: '2026-01-01', modalityId: '1', statusId: '1',
  graduateId: '', graduateMode: 'new' as const, firstNames: 'Pedro', lastNames: 'Núñez Cutipa',
  documentNumber: '', schoolId: '1', academicProgram: '', researchTitle: 'Trabajo ficticio',
}

test('rechaza nombres con números o símbolos y acepta tildes, apóstrofes y guiones', () => {
  for (const firstNames of ['12345 ##', 'Ana123', 'Ana #']) {
    expect(validateExpedientForm({ ...base, firstNames }).firstNames).toBeTruthy()
  }
  expect(validateExpedientForm({ ...base, firstNames: 'María-José', lastNames: 'O’Connor' })).toEqual({})
})

test('acepta 300 caracteres en el nombre completo y rechaza 301', () => {
  expect(validateExpedientForm({ ...base, firstNames: 'Á'.repeat(150), lastNames: 'Ñ'.repeat(149) })).toEqual({})
  expect(validateExpedientForm({ ...base, firstNames: 'Á'.repeat(150), lastNames: 'Ñ'.repeat(150) }).firstNames).toContain('300')
})
