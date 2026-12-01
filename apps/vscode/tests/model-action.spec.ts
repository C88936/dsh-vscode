/**
 * The model status item's click follows the running route: the company
 * listing only applies while the company route is the running one.
 */
import { describe, expect, it } from 'vitest'
import { modelClickAction } from '../src/shared/model-action.ts'

describe('modelClickAction', () => {
  it('lists the company endpoint only while its route is running', () => {
    expect(modelClickAction({ provider: 'company', model: 'qwen-max', configured: true }, 'company', 'http://llm.lan/v1'))
      .toEqual({ kind: 'company' })
  })

  it('asks for the company endpoint when that route runs without one', () => {
    expect(modelClickAction({ provider: 'company', model: '', configured: false }, 'company', ''))
      .toEqual({ kind: 'configure' })
  })

  it('points a different running route at the chat picker instead of the company endpoint', () => {
    expect(modelClickAction({ provider: 'deepseek-official', model: 'deepseek-flash', configured: true }, 'company', 'http://llm.lan/v1'))
      .toEqual({ kind: 'chat', model: 'deepseek-official/deepseek-flash' })
    // A configured company endpoint does not make a foreign route list it.
    expect(modelClickAction({ provider: 'deepseek-official', model: '', configured: false }, 'company', ''))
      .toEqual({ kind: 'chat', model: 'deepseek-official/' })
  })
})
