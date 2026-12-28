/**
 * «Cómo hago para…»: las preguntas de la Ayuda, sin React ni red (`test/nuevo-ayuda.test.mjs`).
 * - Cada respuesta es una o dos frases, con los nombres que están en la pantalla, y el botón que lleva ahí. Si una pantalla cambia el
 *   nombre de un botón, cambia acá: la prueba busca cada «nombre entre comillas» en el código de la versión nueva.
 * - Lo que es de una persona lleva a Personas: la Ayuda no sabe de quién se está hablando.
 */
import type { NombreDeIcono } from '@be/domain';
import type { Abierta } from '../marco/abrir';
import { RUTA_DE_NOVEDADES } from '../marco/secciones';
import { loBuscado, loDice } from '../piezas/como-se-busca';
import { RUTA_DE_COMIDAS, RUTA_DE_HABITUALES, RUTA_DE_PLANTILLAS } from '../plantillas/rutas';

export const RUTA_DE_LA_AYUDA = '/nuevo/ayuda';

/** Un lugar, o una ventana que se abre acá mismo. */
export type Lleva = { readonly texto: string; readonly href: string } | { readonly texto: string; readonly abre: Abierta };

export interface Pregunta {
  readonly clave: string;
  readonly pregunta: string;
  readonly respuesta: string;
  /** Otras palabras con las que se lo busca. */
  readonly tambien: string;
  readonly lleva: Lleva | null;
}

export interface GrupoDePreguntas {
  readonly clave: string;
  readonly titulo: string;
  readonly icono: NombreDeIcono;
  readonly preguntas: readonly Pregunta[];
}

const A_QUIEN = { texto: 'Elegir a la persona', href: '/nuevo/personas' } as const;

export const GRUPOS: readonly GrupoDePreguntas[] = [
  {
    clave: 'empezar',
    titulo: 'Para empezar',
    icono: 'hoy',
    preguntas: [
      { clave: 'invitar', pregunta: 'Sumar a alguien que todavía no usa BE', respuesta: 'Con «Invitar a alguien» elegís qué le pedís compartir y le mandás un enlace, un QR o un código. Decide en su app, y cuando acepta aparece en Personas.', tambien: 'invitacion nueva persona agregar paciente alumno whatsapp qr codigo', lleva: { texto: 'Invitar a alguien', abre: { que: 'invitar' } } },
      { clave: 'pedir', pregunta: 'Sumar a alguien que ya usa BE', respuesta: 'Te pasa su código de vínculo y con «Pedir un vínculo» le mandás el pedido. Lo acepta o no desde su app.', tambien: 'solicitud vinculo codigo', lleva: { texto: 'Pedir un vínculo', abre: { que: 'pedir' } } },
      { clave: 'esperan', pregunta: 'Saber si ya aceptaron lo que mandé', respuesta: 'Las invitaciones y los pedidos sin responder están juntos. Una invitación se puede anular ahí mismo; un pedido lo contesta la persona.', tambien: 'pendientes esperan respuesta anular invitacion', lleva: { texto: 'Ver los que esperan', abre: { que: 'esperan' } } },
      { clave: 'buscar', pregunta: 'Encontrar algo rápido', respuesta: 'Con «Buscar», o Ctrl + K, desde cualquier pantalla. Escribí un nombre y un área para ir derecho: «caro nutri» abre la Nutrición de Carolina.', tambien: 'atajo teclado encontrar persona', lleva: { texto: 'Buscar', abre: { que: 'buscar' } } },
      { clave: 'semana', pregunta: 'Ver qué me toca hoy', respuesta: 'Tu semana junta las revisiones, los borradores y las tomas a medio hacer, cada cosa en su día. Con «Ir de a una» las pasás en orden.', tambien: 'pendientes tareas agenda vencida', lleva: { texto: 'Ir a Tu semana', href: '/nuevo/semana' } },
      { clave: 'novedades', pregunta: 'Ver qué pasó mientras no estaba', respuesta: 'Novedades lo muestra por día y por persona.', tambien: 'avisos notificaciones', lleva: { texto: 'Ir a Novedades', href: RUTA_DE_NOVEDADES } },
    ],
  },
  {
    clave: 'persona',
    titulo: 'Con una persona',
    icono: 'persona',
    preguntas: [
      { clave: 'recorrido', pregunta: 'Entender qué hay en su ficha', respuesta: 'En su ficha, «Más» y después «Ver el recorrido»: te muestra cada parte sobre la pantalla.', tambien: 'guia tutorial explicacion partes', lleva: A_QUIEN },
      { clave: 'pedir-informacion', pregunta: 'Pedirle que conteste un formulario', respuesta: 'En su ficha, «Pedir información». Lo responde en su app, o lo cargan juntos en la charla y después lo confirma.', tambien: 'preguntas anamnesis habitos sueño entrevista', lleva: A_QUIEN },
      { clave: 'chequeo', pregunta: 'Que cuente cómo anduvo cada semana', respuesta: 'En General, «Encender el chequeo semanal» y elegís el día. Lo que contesta se ve al lado de sus registros.', tambien: 'hambre energia descanso chequeo semanal', lleva: A_QUIEN },
      { clave: 'whatsapp', pregunta: 'Escribirle por WhatsApp', respuesta: 'En su ficha, «Más» y «Escribirle por WhatsApp». El mensaje ya viene escrito y lo podés cambiar; se manda desde WhatsApp, no desde BE.', tambien: 'mensaje recordatorio telefono celular', lleva: A_QUIEN },
      { clave: 'nota', pregunta: 'Avisarle algo a quien la acompaña en otra área', respuesta: 'En su ficha, «Más» y «Nota de coordinación». También la lee la persona.', tambien: 'equipo colega coordinar interdisciplina', lleva: A_QUIEN },
      { clave: 'fechas', pregunta: 'Ver todas sus áreas en las mismas fechas', respuesta: 'Es la pestaña General: cada banda es un área y podés sumar otras con «Sumar una banda». Tocá un día para ver qué pasó.', tambien: 'linea de tiempo general cruzar evolucion grafico', lleva: A_QUIEN },
      { clave: 'acceso', pregunta: 'Ver qué comparte, o dejar de acompañarla', respuesta: 'En su ficha, «Más» y «Qué comparte con vos». El engranaje de cada área sirve para pausarla o terminarla; lo guardado no se borra.', tambien: 'permisos pausar terminar vinculo baja', lleva: A_QUIEN },
    ],
  },
  {
    clave: 'planes',
    titulo: 'Planes y revisiones',
    icono: 'plan',
    preguntas: [
      { clave: 'primer-plan', pregunta: 'Armarle su primer plan', respuesta: 'En Nutrición o en Entrenamiento, «Plan». Los pasos van en orden: la evaluación, su objetivo y el plan.', tambien: 'crear dieta rutina objetivo evaluacion', lleva: A_QUIEN },
      { clave: 'cambiar-plan', pregunta: 'Cambiar un plan que ya está activo', respuesta: 'Se arma una versión nueva, y la que rige sigue igual hasta que actives la otra. Con «Comparar» ves qué cambia.', tambien: 'editar corregir modificar version comparar', lleva: A_QUIEN },
      { clave: 'plantilla', pregunta: 'Usar una plantilla con alguien', respuesta: 'Abrila y tocá «Usarla con alguien»: queda un borrador para ajustar antes de activarlo.', tambien: 'copiar rutina modelo base', lleva: { texto: 'Ir a Plantillas', href: RUTA_DE_PLANTILLAS } },
      { clave: 'guardar-plantilla', pregunta: 'Aprovechar un plan para otras personas', respuesta: 'En su plan, «Guardar como plantilla». Va sin su nombre ni tus notas.', tambien: 'reutilizar copiar', lleva: A_QUIEN },
      { clave: 'plan-pdf', pregunta: 'Darle el plan en PDF', respuesta: 'En su plan, «Descargar en PDF».', tambien: 'imprimir hoja papel', lleva: A_QUIEN },
      { clave: 'revision', pregunta: 'Preparar una revisión', respuesta: 'En la pestaña Revisiones elegís el área: a la izquierda ves lo que registró y a la derecha escribís lo que viste y lo que sigue.', tambien: 'control seguimiento informe decision', lleva: A_QUIEN },
      { clave: 'informe', pregunta: 'Mostrarle o mandarle la revisión', respuesta: 'Abrí la revisión: «Presentar» la pasa de a una lámina, y también sale en PDF o como «Resumen en imágenes».', tambien: 'informe pdf imagenes compartir presentacion', lleva: A_QUIEN },
    ],
  },
  {
    clave: 'leer',
    titulo: 'Cómo se lee',
    icono: 'analizar',
    preguntas: [
      { clave: 'guia', pregunta: 'Qué es cada marca de las líneas', respuesta: 'En General, «Cómo se lee» dice qué es cada marca de lo que estás mirando, y trae los números por semana o por día.', tambien: 'guia manual explicacion metricas numeros interpretar grafico punto', lleva: A_QUIEN },
      { clave: 'sin-registro', pregunta: 'Un día sin registro, ¿es un cero?', respuesta: 'No: ese día no hay dato. Puede haber comido o entrenado sin anotarlo. Por eso no entra en ninguna media.', tambien: 'falta vacio hueco cero nada', lleva: null },
      { clave: 'media', pregunta: 'De qué días sale la media', respuesta: 'De los que tienen todas las cantidades. El que tiene alguna sin decir queda afuera. Una semana necesita cuatro días enteros para tener media.', tambien: 'promedio semana subtotal calorias macros', lleva: null },
      { clave: 'sin-confirmar', pregunta: 'Una comida «Sin confirmar»', respuesta: 'Anotó qué opción comió y no dijo cuánto. No se completa con las porciones del plan: queda así hasta que se sepa.', tambien: 'cantidades porciones registro comida', lleva: null },
      { clave: 'fuera-de-lo-indicado', pregunta: 'Una serie fuera de lo indicado', respuesta: 'Hizo más o menos repeticiones, u otro RIR, que los del plan que regía ese día. Es un dato: la lectura la hacés vos.', tambien: 'diferencia repeticiones rir plan entrenamiento', lleva: null },
      { clave: 'no-la-hizo', pregunta: 'Una sesión que no está anotada', respuesta: 'La cruz quiere decir que avisó que no la hizo. Si estaba prevista y no hay registro, puede haberla hecho igual.', tambien: 'cruz falto entrenamiento dia', lleva: null },
      { clave: 'uno-rm', pregunta: 'De dónde sale el 1RM estimado', respuesta: 'De la serie más pesada que la persona escribió con RIR de 0 a 2 y hasta 12 repeticiones contando el RIR, en los básicos con barra. Es una cuenta de BE, no una prueba de máxima.', tambien: 'fuerza maxima repeticion epley kilos', lleva: null },
      { clave: 'clases', pregunta: 'Medido, reportado o calculado', respuesta: 'Lo medido se tomó en la toma, lo reportado lo dijo la persona y lo calculado sale de una ecuación. Con otra ecuación da otro número.', tambien: 'antropometria grasa musculo ecuacion estimacion', lleva: null },
      { clave: 'se-corta', pregunta: 'Una línea que se corta', respuesta: 'Cambió el protocolo o el método con que se midió, y esas tomas no se comparan entre sí.', tambien: 'comparar tomas protocolo antropometria interrumpida', lleva: null },
      { clave: 'coinciden', pregunta: 'Dos cosas que cambian a la vez', respuesta: 'Se ven juntas porque pasaron en las mismas fechas; eso no dice que una cause la otra. La relación la escribís vos, en la revisión.', tambien: 'causa relacion cruce correlacion', lleva: null },
      { clave: 'sin-aplicar', pregunta: 'Hice la revisión y el plan sigue igual', respuesta: 'Registrarla deja escrito lo que viste. El plan cambia cuando la aplicás y activás la versión nueva; hasta ahí, la persona sigue con la de siempre.', tambien: 'aplicar activar revision version borrador', lleva: null },
    ],
  },
  {
    clave: 'medidas',
    titulo: 'Medidas y fotos',
    icono: 'antropometria',
    preguntas: [
      { clave: 'toma', pregunta: 'Cargar sus medidas', respuesta: 'En Antropometría, «Nueva toma». Si no la terminás, cerrala con «Seguir después»: queda guardada y la retomás cuando quieras.', tambien: 'antropometria pliegues perimetros peso medir', lleva: A_QUIEN },
      { clave: 'lamina', pregunta: 'Darle una lámina con sus medidas', respuesta: 'En Antropometría, «Armar la lámina» y elegís qué va.', tambien: 'antropometria imprimir pdf imagen', lleva: A_QUIEN },
      { clave: 'fotos', pregunta: 'Comparar sus fotos', respuesta: 'En Antropometría, «Fotos». Están solo si las comparte con vos, y las puede retirar cuando quiera.', tambien: 'antes despues chequeo postura', lleva: A_QUIEN },
    ],
  },
  {
    clave: 'biblioteca',
    titulo: 'Tu biblioteca',
    icono: 'plantillas',
    preguntas: [
      { clave: 'alimento', pregunta: 'Sumar un alimento que no está', respuesta: 'Con «Traer por código de barras», o a mano con lo que dice la etiqueta.', tambien: 'producto envase etiqueta cargar comida', lleva: { texto: 'Ir a Alimentos', href: '/nuevo/alimentos' } },
      { clave: 'ejercicio', pregunta: 'Sumar un ejercicio que no está', respuesta: '«Crear un ejercicio» desde cero, o «Traer de wger», un catálogo abierto. También podés partir de uno de BE y editar una copia.', tambien: 'cargar imagen foto movimiento', lleva: { texto: 'Ir a Ejercicios', href: '/nuevo/ejercicios' } },
      { clave: 'receta', pregunta: 'Encontrar una receta con lo que hay en casa', respuesta: 'En Recetas, «Por ingrediente»: elegís lo que tiene que llevar y lo que no.', tambien: 'cocina ingredientes filtro', lleva: { texto: 'Ir a Recetas', href: '/nuevo/recetas' } },
      { clave: 'comidas', pregunta: 'Ver mis plantillas de comidas', respuesta: 'Están en Plantillas, en Comidas. Se guardan desde el plan de alguien.', tambien: 'dieta menu nutricion', lleva: { texto: 'Ir a las de comidas', href: RUTA_DE_COMIDAS } },
      { clave: 'bloques', pregunta: 'Guardar una entrada en calor para varias rutinas', respuesta: 'Armando un plan, en los tres puntos de un ejercicio, «Guardar en un bloque», y marcás los que van juntos. Después, «Sumar un bloque».', tambien: 'mini plantilla grupo ejercicios movilidad repetir', lleva: { texto: 'Ir a Habituales', href: RUTA_DE_HABITUALES } },
      { clave: 'habituales', pregunta: 'Tener a mano lo que más uso', respuesta: 'En Habituales guardás los ejercicios y los alimentos que repetís.', tambien: 'favoritos frecuentes', lleva: { texto: 'Ir a Habituales', href: RUTA_DE_HABITUALES } },
    ],
  },
  {
    clave: 'cuenta',
    titulo: 'Tu cuenta',
    icono: 'engranaje',
    preguntas: [
      { clave: 'clave', pregunta: 'Cambiar mi contraseña', respuesta: 'En Tu cuenta, «Cambiar la contraseña». Hoy el código te lo da Administración, y cuando te lo dan se cierran tus sesiones en todos lados.', tambien: 'password olvide acceso google', lleva: { texto: 'Ir a Tu cuenta', href: '/nuevo/cuenta' } },
      { clave: 'foto', pregunta: 'Cambiar mi foto o mi nombre', respuesta: 'En Tu cuenta, arriba de todo. El nombre con el que te ven las personas que acompañás lo cambia Administración.', tambien: 'retrato perfil imagen apellido iniciales', lleva: { texto: 'Ir a Tu cuenta', href: '/nuevo/cuenta' } },
      { clave: 'datos', pregunta: 'Descargar o corregir mis datos', respuesta: 'En Tu cuenta, «Descargar» te da un archivo con lo tuyo. Con «Hacer un pedido» pedís saber, corregir o suprimir, y se responde en el plazo de la ley.', tambien: 'privacidad derechos exportar bajar borrar eliminar', lleva: { texto: 'Ir a Tu cuenta', href: '/nuevo/cuenta' } },
      { clave: 'cerrar', pregunta: 'Cerrar mi cuenta', respuesta: 'En Tu cuenta, abajo de todo, «Cerrar mi cuenta». Antes te dice qué pasa con cada cosa, y no se deshace.', tambien: 'baja borrar eliminar cuenta', lleva: { texto: 'Ir a Tu cuenta', href: '/nuevo/cuenta' } },
      { clave: 'sesion', pregunta: 'Dejé la cuenta abierta en otro equipo', respuesta: 'En Tu cuenta, «Cerrar todas»: se cierra en todos lados, también donde estás.', tambien: 'sesion seguridad robo celular computadora', lleva: { texto: 'Ir a Tu cuenta', href: '/nuevo/cuenta' } },
      { clave: 'asistente', pregunta: 'Conectar un asistente como Claude', respuesta: 'En Tu cuenta, «Conectar un asistente» crea una clave. Con ella busca en el catálogo y en tus plantillas; no ve a las personas.', tambien: 'ia inteligencia artificial mcp chatgpt clave conexion', lleva: { texto: 'Ir a Tu cuenta', href: '/nuevo/cuenta' } },
      { clave: 'tema', pregunta: 'Verlo claro u oscuro', respuesta: 'En Tu cuenta, «Cómo se ve BE». Se guarda en este equipo.', tambien: 'tema apariencia noche color modo', lleva: { texto: 'Ir a Tu cuenta', href: '/nuevo/cuenta' } },
      { clave: 'anterior', pregunta: 'Volver a la versión anterior', respuesta: 'Sigue entera y con los mismos datos. También está en «Tu cuenta», al pie de la barra; en el teléfono, primero tocá «Secciones».', tambien: 'vieja antes pro', lleva: { texto: 'Abrir la versión anterior', href: '/pro' } },
    ],
  },
];

/** Cada grupo con lo que coincide; uno que queda sin nada no va. Sin nada escrito, todo. */
export function buscarEnLaAyuda(texto: string): readonly GrupoDePreguntas[] {
  const buscado = loBuscado(texto);
  if (buscado.length === 0) return GRUPOS;
  return GRUPOS.map((g) => ({ ...g, preguntas: g.preguntas.filter((p) => loDice(`${p.pregunta} ${p.respuesta} ${p.tambien} ${g.titulo}`, buscado)) })).filter((g) => g.preguntas.length > 0);
}
export const cuantasSon = (grupos: readonly GrupoDePreguntas[]): number => grupos.reduce((n, g) => n + g.preguntas.length, 0);
