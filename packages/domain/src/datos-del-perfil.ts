/**
 * DL-208 (pedido de Dirección del 2026-12-02): el sexo para los cálculos y el teléfono celular de la persona, que ella carga
 * desde la APK («la persona solo toca la aplicación; esa es su herramienta») y que el profesional con un vínculo activo usa
 * en la web. Lo que no depende de una pantalla, para la APK y el website (09v7 T21: una sola definición):
 * - **El teléfono desde dos campos** (código de país, 54 por omisión, y número): en la Argentina el celular lleva un 9 entre
 *   el código de país y el de área (54 9 11 …), que es como lo marca WhatsApp; la persona escribe el número de siempre, con
 *   el código de área y sin el 0 ni el 15, y la APK le agrega el 9.
 * - **El teléfono legible** para el profesional («+54 9 11 5555-0000») y el enlace para escribirle por WhatsApp.
 * - **Qué falta** para la tarjeta «Completá tus datos (2)» de Inicio.
 * - **Los textos** de la APK y del website. Nunca califican a la persona.
 *
 * Datos personales (08 §11): el teléfono es C3, contacto mínimo del vínculo. No va a los logs, ni a los avisos push, ni a
 * los correos; la auditoría registra la operación, no el valor.
 */
import { telefonoNormalizado, type SexoParaLosCalculos } from './contratos-perfil-propio';

/** El código de país que la APK propone: la Argentina. */
export const CODIGO_DE_PAIS_POR_OMISION = '54';

/** Lo que dice el campo del teléfono cuando no se puede guardar. */
export type ProblemaDelTelefono = 'CODIGO_DE_PAIS' | 'NUMERO' | 'SIN_EL_15';

export type TelefonoEscrito = { readonly ok: true; readonly telefono: string } | { readonly ok: false; readonly problema: ProblemaDelTelefono };

const soloDigitos = (texto: string): string => texto.normalize('NFKC').replace(/\D/g, '');

/**
 * El teléfono completo, listo para API-ACC-10, desde lo que escribió la persona en los dos campos.
 * - El código de país: de 1 a 3 dígitos, sin 0 adelante (el «+» se ignora).
 * - En la Argentina (54): sin el 0 de adelante, el número tiene 10 dígitos (código de área y número); se le agrega el 9
 *   del celular. Si ya lo trae (11 dígitos que empiezan con 9), queda. Con 12 dígitos y un 15, falta sacar el 15: no se
 *   adivina dónde termina el código de área.
 * - En otro país: el código y el número juntos, de 8 a 15 dígitos.
 */
export function telefonoDesdeLoEscrito(codigoDePais: string, numero: string): TelefonoEscrito {
  const codigo = soloDigitos(codigoDePais);
  if (!/^[1-9]\d{0,2}$/.test(codigo)) return { ok: false, problema: 'CODIGO_DE_PAIS' };
  let n = soloDigitos(numero);
  if (codigo === '54') {
    n = n.replace(/^0+/, '');
    if (n.length === 12 && n.includes('15')) return { ok: false, problema: 'SIN_EL_15' };
    if (n.length === 10 && !n.startsWith('9')) n = `9${n}`;
    if (!(n.length === 11 && n.startsWith('9'))) return { ok: false, problema: 'NUMERO' };
  }
  const telefono = telefonoNormalizado(`${codigo}${n}`);
  return telefono ? { ok: true, telefono } : { ok: false, problema: 'NUMERO' };
}

/**
 * Los dos campos desde un teléfono guardado, para editarlo: el código y el número como se escribe en el país. Un celular
 * argentino se muestra sin el 9 («11 5555 0000»), que la APK vuelve a poner al guardar. Sin teléfono, el código por omisión.
 */
export function camposDelTelefono(telefono: string | null | undefined): { readonly codigoDePais: string; readonly numero: string } {
  if (!telefono) return { codigoDePais: CODIGO_DE_PAIS_POR_OMISION, numero: '' };
  if (telefono.startsWith('549') && telefono.length === 13) return { codigoDePais: '54', numero: agrupar(telefono.slice(3), false) };
  if (telefono.startsWith('54')) return { codigoDePais: '54', numero: telefono.slice(2) };
  // Sin una tabla de códigos de país, el número va entero en el campo del número, con el código vacío para elegirlo.
  return { codigoDePais: '', numero: telefono };
}

/**
 * Un celular argentino de 10 dígitos (área y número), en grupos: «11 5555-0000» si el área es 11; si no, «351 555-0000»
 * (la mayoría de las áreas del interior tiene 3 dígitos; con una de 4, los dígitos son los mismos y solo cambia el corte).
 */
function agrupar(diez: string, conGuion: boolean): string {
  const area = diez.startsWith('11') ? 2 : 3;
  const resto = diez.slice(area);
  return `${diez.slice(0, area)} ${resto.slice(0, resto.length - 4)}${conGuion ? '-' : ' '}${resto.slice(-4)}`;
}

/** El teléfono para leerlo: «+54 9 11 5555-0000» un celular argentino; otro, «+» y sus dígitos. */
export function telefonoLegible(telefono: string): string {
  if (telefono.startsWith('549') && telefono.length === 13) return `+54 9 ${agrupar(telefono.slice(3), true)}`;
  return `+${telefono}`;
}

/** El enlace para escribirle por WhatsApp: `https://wa.me/` y los dígitos, sin el «+» (así lo pide WhatsApp). */
export const enlaceDeWhatsApp = (telefono: string): string => `https://wa.me/${telefono.replace(/\D/g, '')}`;

/** Lo que el perfil todavía no tiene, en el orden de la sección: el sexo para los cálculos y el teléfono. */
export type DatoDelPerfil = 'SEXO' | 'TELEFONO';

/**
 * Lo que falta para la tarjeta de Inicio. «Prefiero no decirlo» es una respuesta: el sexo deja de faltar. Sin saberlo (un
 * perfil leído sin la capacidad, con los dos `undefined`), no falta nada: la tarjeta no se dibuja por un dato que no leyó.
 */
export function datosDelPerfilQueFaltan(perfil: { readonly sex?: SexoParaLosCalculos | null; readonly phone?: string | null }): DatoDelPerfil[] {
  const faltan: DatoDelPerfil[] = [];
  if (perfil.sex === null) faltan.push('SEXO');
  if (perfil.phone === null) faltan.push('TELEFONO');
  return faltan;
}

/** Los textos de la APK (Cuenta › Mis datos e Inicio) y del website (el encabezado de la ficha). */
export const COPY_DATOS_DEL_PERFIL = {
  /** La sección de Mis datos. «Tus datos» ya es la pantalla de los derechos (descargar, pedir): este título no la repite. */
  titulo: 'Datos para tus profesionales',
  sexo: 'Sexo para los cálculos',
  opcionesDeSexo: { FEMENINO: 'Femenino', MASCULINO: 'Masculino', NO_INDICA: 'Prefiero no decirlo' } satisfies Readonly<Record<SexoParaLosCalculos, string>>,
  sexoParaQue: 'Las fórmulas de energía y de composición corporal usan el sexo biológico. Si preferís no decirlo, tu profesional lo elige en cada cálculo.',
  telefono: 'Teléfono celular',
  telefonoParaQue: 'Lo ven los profesionales con los que estás conectado, para escribirte.',
  codigoDePais: 'Código de país',
  numero: 'Número',
  comoEscribirlo: 'Con el código de área, sin el 0 ni el 15. Por ejemplo: 11 5555 0000.',
  problemaDelTelefono: {
    CODIGO_DE_PAIS: 'Revisá el código de país: son de 1 a 3 números, como 54.',
    NUMERO: 'Revisá el número: con el código de área, sin el 0 ni el 15.',
    SIN_EL_15: 'Sacale el 15: con el código de área van 10 números.',
  } satisfies Readonly<Record<ProblemaDelTelefono, string>>,
  quitarTelefono: 'Quitar el teléfono',
  sinTelefono: 'Sin teléfono: tus profesionales no lo ven.',
  guardar: 'Guardar',
  guardando: 'Guardando…',
  guardado: 'Guardado.',
  noSeGuardo: 'No pudimos guardar tus datos. Probá de nuevo.',
  sinConexion: 'No hay conexión: no sabemos si el cambio quedó. Probá de nuevo.',
  cambioEnOtroLugar: 'Tus datos cambiaron en otro lugar. Ya ves lo último: revisalo y volvé a guardar.',
  ningunoEsObligatorio: 'Ninguno es obligatorio.',
  /** La tarjeta de Inicio, hasta que estén o la persona la cierre. */
  tarjeta: {
    titulo: (faltan: number) => `Completá tus datos (${faltan})`,
    cuerpo: 'Tu sexo para los cálculos y tu celular, para que tus profesionales puedan escribirte. Ninguno es obligatorio.',
    completar: 'Completar',
    ahoraNo: 'Ahora no',
  },
  /** El encabezado de la ficha, en la web. Sin teléfono, nada: no un «sin dato». */
  ficha: {
    telefono: 'Teléfono',
    escribirPorWhatsApp: 'Escribir por WhatsApp',
    copiarNumero: 'Copiar el número',
    copiado: 'Número copiado',
    noSeCopio: 'No se pudo copiar: seleccioná el número.',
  },
} as const;
