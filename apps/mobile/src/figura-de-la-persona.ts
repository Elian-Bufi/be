/**
 * Qué figura se dibuja en «Mi evolución» (DL-208; propuesta de Antropometría del 2026-12-02, A2): una sola regla para el
 * mapa y para Progreso, resuelta antes del primer dibujo.
 *
 * **Desde el 2026-12-03 (críticas de Dirección a la 0.35) la persona no la elige**: salió «Figura: Mujer». Además, con la
 * cuenta de Diego (un hombre, con las fórmulas «hombres» en sus tomas) la app dibujaba una mujer: la regla de antes ponía
 * primero lo elegido en la vista (se recordaba toda la sesión) y, sin sexo en el perfil, «lo último elegido» guardado en
 * el teléfono, **que no era de la cuenta** (la misma clave para cualquiera que entrara en ese teléfono). Ahora, en orden:
 * 1. **el sexo registrado en el perfil**: Femenino → Mujer, Masculino → Hombre;
 * 2. **el de las fórmulas de las tomas**: si sus ecuaciones son «de hombres» o «de mujeres» (las eligió el profesional al
 *    medir), el mismo dato que usó la fórmula;
 * 3. **Hombre**, la figura de la lámina.
 * «Prefiero no decirlo» es una respuesta, pero no elige un dibujo: sigue la regla desde el paso 2. La figura es solo el
 * dibujo: no cambia ningún dato ni ningún cálculo.
 *
 * Lógica pura, sin React: la prueba con Jest en `figura-de-la-persona.test.ts`.
 */
import { nombreDeMetodo, type SexoDeLaLamina, type SexoParaLosCalculos } from '@be/domain';

export type OrigenDeLaFigura = 'PERFIL' | 'TOMA' | 'OMISION';

export interface FiguraDeLaPersona {
  readonly sexo: SexoDeLaLamina;
  readonly origen: OrigenDeLaFigura;
}

/** La figura del sexo declarado en el perfil; «Prefiero no decirlo» no elige ninguna. */
export const FIGURA_DEL_SEXO_DECLARADO: Readonly<Record<SexoParaLosCalculos, SexoDeLaLamina | null>> = { FEMENINO: 'MUJER', MASCULINO: 'HOMBRE', NO_INDICA: null };

export function figuraQueSeDibuja({
  delPerfil,
  deLaToma,
}: {
  /** El sexo del perfil, o `null` si la persona no lo dijo o no se pudo leer. */
  readonly delPerfil: SexoParaLosCalculos | null;
  /** El de las fórmulas de las tomas (`sexoDeLasFormulas`), o `null` si ninguna depende del sexo. */
  readonly deLaToma: SexoDeLaLamina | null;
}): FiguraDeLaPersona {
  const declarada = delPerfil ? FIGURA_DEL_SEXO_DECLARADO[delPerfil] : null;
  if (declarada) return { sexo: declarada, origen: 'PERFIL' };
  if (deLaToma) return { sexo: deLaToma, origen: 'TOMA' };
  return { sexo: 'HOMBRE', origen: 'OMISION' };
}

/** Lo mínimo de una toma para leer sus fórmulas: el método de cada resultado. */
export interface TomaConFormulas {
  readonly derivadas: readonly { readonly actual: { readonly grupo?: { readonly methodVersionId?: string | null } | null } }[];
}

/**
 * El sexo de las fórmulas de una toma, por el nombre de sus métodos («Durnin y Womersley, hombres», «Kerr, piel de
 * mujeres»). Se miran las tomas en el orden dado (la que se ve primero, después las demás de la más nueva a la más vieja)
 * y vale la primera que lo diga sin contradecirse. `null` si ninguna fórmula depende del sexo.
 */
export function sexoDeLasFormulas(tomas: readonly TomaConFormulas[]): SexoDeLaLamina | null {
  for (const toma of tomas) {
    const sexos = new Set<SexoDeLaLamina>();
    for (const d of toma.derivadas) {
      const metodo = nombreDeMetodo(d.actual.grupo?.methodVersionId ?? null) ?? '';
      if (/\bhombres\b/i.test(metodo)) sexos.add('HOMBRE');
      if (/\bmujeres\b/i.test(metodo)) sexos.add('MUJER');
    }
    if (sexos.size === 1) return [...sexos][0]!;
  }
  return null;
}
