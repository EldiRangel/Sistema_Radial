import { describe, expect, it } from 'vitest'
import { resolveMediaPath } from '../../src/main/media'

describe('rutas de medios', () => {
  it('resuelve claves relativas dentro de la carpeta de medios', () => {
    const root = 'C:\\radioflow\\media'

    expect(resolveMediaPath(root, 'jingles/apertura.wav')).toBe(
      'C:\\radioflow\\media\\jingles\\apertura.wav'
    )
    expect(resolveMediaPath(root, 'musica\\tema.mp3')).toBe(
      'C:\\radioflow\\media\\musica\\tema.mp3'
    )
  })

  it('rechaza rutas absolutas, escapes y formatos no permitidos', () => {
    const root = 'C:\\radioflow\\media'

    expect(() => resolveMediaPath(root, 'C:\\Windows\\tema.wav')).toThrow()
    expect(() => resolveMediaPath(root, '\\\\servidor\\tema.wav')).toThrow()
    expect(() => resolveMediaPath(root, '../tema.wav')).toThrow()
    expect(() => resolveMediaPath(root, 'jingles/../../tema.wav')).toThrow()
    expect(() => resolveMediaPath(root, 'jingles/script.exe')).toThrow()
    expect(() => resolveMediaPath(root, '')).toThrow()
  })
})
