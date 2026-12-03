/**
 * Qué figura se dibuja en «Mi evolución» (DL-208; propuesta de Antropometría del 2026-12-02, A2): una sola regla para el
 * mapa y para Progreso, resuelta antes del primer dibujo. En orden:
 * 1. **lo elegido en esta vista**, que vale solo para mirar (se recuerda mientras dure la sesión);
 * 2. **el sexo del perfil**: Femenino → Mujer, Masculino → Hombre;
 * 3. **lo último elegido** en este teléfono;
 * 4. **Hombre**, la figura de la lámina, con un aviso discreto: «elegila».
 * «Prefiero no decirlo» es una respuesta, pero no elige un dibujo: sigue la regla desde el paso 3. La figura es solo el
 * dibujo: no cambia ningún dato ni ningún cálculo.
 *
 * Lógica pura, sin React: la prueba con Jest en `figura-de-la-persona.test.ts`.
 */
import { COPY_ANTROPOMETRIA, type SexoDeLaLamina, type SexoParaLosCalculos } from '@be/domain';

export type OrigenDeLaFigura = 'VISTA' | 'PERFIL' | 'ULTIMA' | 'OMISION';

export interface FiguraDeLaPersona {
  readonly sexo: SexoDeLaLamina;
  readonly origen: OrigenDeLaFigura;
}

/** La figura del sexo declarado en el perfil; «Prefiero no decirlo» no elige ninguna. */
export const FIGURA_DEL_SEXO_DECLARADO: Readonly<Record<SexoParaLosCalculos, SexoDeLaLamina | null>> = { FEMENINO: 'MUJER', MASCULINO: 'HOMBRE', NO_INDICA: null };

export function figuraQueSeDibuja({
  enLaVista,
  delPerfil,
  ultima,
}: {
  readonly enLaVista: SexoDeLaLamina | null;
  /** El sexo del perfil, o `null` si la persona no lo dijo o no se pudo leer. */
  readonly delPerfil: SexoParaLosCalculos | null;
  readonly ultima: SexoDeLaLamina | null;
}): FiguraDeLaPersona {
  if (enLaVista) return { sexo: enLaVista, origen: 'VISTA' };
  const declarada = delPerfil ? FIGURA_DEL_SEXO_DECLARADO[delPerfil] : null;
  if (declarada) return { sexo: declarada, origen: 'PERFIL' };
  if (ultima) return { sexo: ultima, origen: 'ULTIMA' };
  return { sexo: 'HOMBRE', origen: 'OMISION' };
}

/** Lo guardado en el teléfono como «lo último elegido»: solo una de las dos figuras; cualquier otra cosa, nada. */
export const figuraGuardada = (valor: string | null): SexoDeLaLamina | null => (valor === 'HOMBRE' || valor === 'MUJER' ? valor : null);

const NOMBRE: Readonly<Record<SexoDeLaLamina, string>> = { HOMBRE: COPY_ANTROPOMETRIA.figuraHombre, MUJER: COPY_ANTROPOMETRIA.figuraMujer };

/** De dónde sale la figura, como lo dice el lector de pantalla. */
const DE_DONDE: Readonly<Record<OrigenDeLaFigura, string>> = {
  VISTA: 'la elegiste acá',
  PERFIL: 'según tu perfil',
  ULTIMA: 'la que elegiste la última vez',
  OMISION: 'la de la lámina; podés elegir la tuya',
};

/** El aviso discreto al lado de la figura por omisión: que se puede elegir. Solo ahí. */
export const AVISO_DE_LA_FIGURA_POR_OMISION = 'elegila';

export interface TextosDeLaFigura {
  /** «Hombre» o «Mujer», a la vista después de «Figura:». */
  readonly nombre: string;
  /** El aviso discreto, solo con la figura por omisión. */
  readonly aviso: string | null;
  /** La otra figura: tocar el control cambia a ella. */
  readonly otra: SexoDeLaLamina;
  /** Lo que lee TalkBack: «Figura: Mujer, según tu perfil». */
  readonly paraLeer: string;
  /** Qué pasa al tocar: «Pasa a la figura de hombre. Es solo el dibujo: no cambia ningún dato.» */
  readonly pista: string;
}

export function textosDeLaFigura(f: FiguraDeLaPersona): TextosDeLaFigura {
  const otra: SexoDeLaLamina = f.sexo === 'HOMBRE' ? 'MUJER' : 'HOMBRE';
  return {
    nombre: NOMBRE[f.sexo],
    aviso: f.origen === 'OMISION' ? AVISO_DE_LA_FIGURA_POR_OMISION : null,
    otra,
    paraLeer: `${COPY_ANTROPOMETRIA.figura}: ${NOMBRE[f.sexo]}, ${DE_DONDE[f.origen]}`,
    pista: `Pasa a la figura de ${NOMBRE[otra].toLocaleLowerCase('es-AR')}. Es solo el dibujo: no cambia ningún dato.`,
  };
}
