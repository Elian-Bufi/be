'use client';

/**
 * «Configurar el plan»: cuándo empieza y cuánto dura, para qué es, una nota tuya, cómo se pide el esfuerzo, a cuánto se redondean las
 * cargas y qué se le pregunta al registrar. Se aplica todo junto y es un solo paso para deshacer.
 * - **El fin sale del inicio y las semanas;** elegir el fin cambia las semanas.
 * - **Cambiar la intensidad dice qué pasa con los ejercicios** que van de otra forma, y se elige si pasan. Entre RIR y RPE no se pierde
 *   nada: es la misma medida.
 */
import { COPY_PREPARACION_DE_PLANTILLA, COPY_ESFUERZO_DE_CADA_SERIE as DE_LA_SERIE, COPY_ESFUERZO_DE_LA_SESION as DE_LA_SESION, finDelPlan, REDONDEO_POR_OMISION, REDONDEOS_DE_LAS_CARGAS, semanasQueSumanLasFases, type RedondeoDeLasCargas } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { CampoDeFecha } from '../../../../../components/campo-de-fecha';
import { ExplicacionAPedido } from '../../../../../components/explicacion-a-pedido';
import { Icono } from '../../../../../components/icono';
import { conAnotacionesDelPlan, conFin, conInicio, conObjetivo, conSemanasDelPlan } from '../../../../pro/advisees/training/fases-del-plan';
import { guardadoDeLaIntensidad, INTENSIDADES, intensidadElegida, type IntensidadElegida } from '../../../../pro/advisees/training/intensidad-del-plan';
import { Campo, Casilla } from '../../../piezas/campo';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { conLaConfiguracion, conLaUnicaFase, cuantosConOtroCriterio } from '../cambios';
import { useMesa } from '../contexto';
import { comoSuman, leerSemanas, TOPE_DEL_PLAN } from '../semanas';
import { Semanas } from './semanas';
import type { PropsDeUnaVentana } from './index';

const FORMAS: Readonly<Record<IntensidadElegida, { readonly nombre: string; readonly que: string }>> = {
  RIR: { nombre: 'RIR', que: 'cuántas repeticiones quedan en reserva' },
  RPE: { nombre: 'RPE', que: 'del 6 al 10, qué tan duro fue' },
  PERCENT_RM: { nombre: '% del 1RM', que: 'BE calcula los kilos' },
  NONE: { nombre: 'Sin esfuerzo', que: 'solo carga y repeticiones' },
};
const DEL_REDONDEO = (r: RedondeoDeLasCargas): string => (r === 'AUTO' ? 'Según con qué se hace' : `${String(r).replace('.', ',')} kg`);
const esLaMismaMedida = (a: IntensidadElegida, b: IntensidadElegida): boolean => [a, b].every((x) => x === 'RIR' || x === 'RPE');

export function VentanaDeConfigurar({ alCerrar }: PropsDeUnaVentana) {
  const id = useId();
  const { borrador, persona, cambiar } = useMesa();
  const { estado, guardado } = borrador;
  const antes = estado.planificacion;
  const [p, setP] = useState(antes);
  const [semanas, setSemanas] = useState(antes.weeks === null ? '' : String(antes.weeks));
  const intensidadDeAntes = intensidadElegida(antes, estado.notacion);
  const [intensidad, setIntensidad] = useState(intensidadDeAntes);
  const [pasarlos, setPasarlos] = useState(true);
  const [seIntento, setSeIntento] = useState(false);
  const deAntes = estado.plantilla;
  const [datos, setDatos] = useState(deAntes);

  const semanasMal = semanas.trim() !== '' && leerSemanas(semanas, TOPE_DEL_PLAN) === null;
  const conOtra = intensidad === intensidadDeAntes ? 0 : cuantosConOtroCriterio(estado, guardadoDeLaIntensidad(intensidad, estado.notacion).intensity);
  const cambio = JSON.stringify(p) !== JSON.stringify(antes) || intensidad !== intensidadDeAntes || semanas.trim() !== (antes.weeks === null ? '' : String(antes.weeks)) || JSON.stringify(datos) !== JSON.stringify(deAntes);
  // En un plan de antes, sin esto escrito, BE lo resuelve con lo que la persona ya registró.
  const porLosRegistros = p.askSetEffort === undefined && guardado.plan?.askSetEffort === true;
  const notacion = intensidad === 'RIR' || intensidad === 'RPE' ? intensidad : null;

  const ponerSemanas = (v: string) => {
    setSemanas(v);
    setP((x) => conSemanasDelPlan(x, leerSemanas(v, TOPE_DEL_PLAN)));
  };
  const aplicar = (e: FormEvent) => {
    e.preventDefault();
    if (semanasMal) return setSeIntento(true);
    const g = guardadoDeLaIntensidad(intensidad, estado.notacion);
    if (cambio) cambiar((x) => ({ ...conLaConfiguracion(x, { planificacion: { ...p, intensity: g.intensity }, notacion: g.notacion, pasarlos: pasarlos && conOtra > 0 }), ...(datos ? { plantilla: datos } : {}) }), { que: persona ? 'Cambiaste cómo está configurado el plan.' : 'Cambiaste cómo está configurada la plantilla.' });
    alCerrar();
  };

  return (
    <Ventana
      titulo={persona ? 'Configurar el plan' : 'Configurar la plantilla'}
      bajada={persona ? 'De acá salen las fechas de cada fase, el almanaque y cómo se pide el esfuerzo.' : COPY_PREPARACION_DE_PLANTILLA.sinDias}
      ancho="grande"
      sinGuardar={!cambio ? null : persona ? 'cómo está configurado el plan' : 'cómo está configurada la plantilla'}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton">
            Aplicar
          </button>
        </>
      }
    >
      <form id={id} className="be-mesaent-configurar" onSubmit={aplicar} noValidate>
        <div className="be-formulario">
          {datos?.nueva ? (
            <>
              <Campo etiqueta={COPY_PREPARACION_DE_PLANTILLA.nombre} valor={datos.nombre} maximo={120} alCambiar={(nombre) => setDatos({ ...datos, nombre })} ayuda={COPY_PREPARACION_DE_PLANTILLA.nombreAyuda} />
              <Campo etiqueta={COPY_PREPARACION_DE_PLANTILLA.descripcion} opcional valor={datos.descripcion} maximo={1000} renglones={3} alCambiar={(descripcion) => setDatos({ ...datos, descripcion })} />
            </>
          ) : datos ? (
            <p className="be-nota">El nombre y la descripción se cambian en la plantilla, sin crear una versión.</p>
          ) : null}
          <div className="be-mesaent-fechas">
            {persona ? <CampoDeFecha id={`${id}-inicio`} etiqueta="Empieza" value={p.startDate ?? ''} onChange={(f) => setP((x) => conInicio(x, f))} vaciable /> : null}
            <Semanas etiqueta="Semanas" valor={semanas} alCambiar={ponerSemanas} maximo={TOPE_DEL_PLAN} error={semanasMal && seIntento ? `Van de 1 a ${TOPE_DEL_PLAN} semanas, en números enteros.` : null} />
            {persona && p.startDate ? (
              <CampoDeFecha
                id={`${id}-fin`}
                etiqueta="Termina"
                value={p.weeks ? finDelPlan(p.startDate, p.weeks) : ''}
                min={p.startDate}
                onChange={(f) => {
                  if (!f) return;
                  const conEse = conFin(p, f);
                  setP(conEse);
                  setSemanas(conEse.weeks === null ? '' : String(conEse.weeks));
                }}
              />
            ) : null}
          </div>
          <p className="be-nota" role="status">
            {persona && !p.startDate ? 'Elegí cuándo empieza: con eso, cada fase y cada sesión tienen sus fechas.' : (comoSuman(semanasQueSumanLasFases(conLaUnicaFase(estado, p), estado.bloques), p.weeks) ?? '')}
          </p>
          {persona ? (
            <>
              <Campo etiqueta="Para qué es este plan" opcional valor={p.goal ?? ''} maximo={1000} renglones={3} alCambiar={(v) => setP((x) => conObjetivo(x, v))} ayuda="En tus palabras. Por ahora la app no se lo muestra." />
              <Campo
                etiqueta={
                  <>
                    <Icono nombre="candado" tamano={15} /> Anotación tuya
                  </>
                }
                opcional
                valor={p.privateNotes?.plan ?? ''}
                maximo={4000}
                renglones={3}
                alCambiar={(v) => setP((x) => conAnotacionesDelPlan(x, v))}
                ayuda="No la ve: ni en la app ni en lo que descarga."
              />
            </>
          ) : null}
        </div>
        <div className="be-formulario">
          <fieldset className="be-mesaent-formas">
            <legend>Cómo pedís el esfuerzo</legend>
            <ExplicacionAPedido nombre="Qué es cada forma de pedir el esfuerzo" como="div" lugar="esquina" conCartel={false}>
              <p className="nota">RIR son las repeticiones que quedan en reserva: RIR 2 es parar cuando podrías hacer dos más. RPE dice lo mismo al revés: RPE 8 es RIR 2.</p>
              <p className="nota">El 1RM es lo máximo que levanta una sola vez. Con un porcentaje, BE calcula los kilos y los redondea.</p>
            </ExplicacionAPedido>
            <div>
              {/* Cómo se escribe el esfuerzo es de cada plan: una plantilla no lo guarda. */}
              {INTENSIDADES.filter((i) => persona || i !== 'RPE').map((i) => (
                <label key={i} className="be-mesaent-forma">
                  <input type="radio" name={`${id}-forma`} checked={i === intensidad} onChange={() => setIntensidad(i)} />
                  <span>
                    <strong>{FORMAS[i].nombre}</strong>
                    <small>{FORMAS[i].que}</small>
                  </span>
                </label>
              ))}
            </div>
            <p className="be-nota">Un ejercicio puede ir de otra forma: se cambia en su fila.</p>
            {conOtra > 0 ? (
              <Casilla marcada={pasarlos} alCambiar={setPasarlos} detalle="Pierden el esfuerzo que tienen escrito, y lo escribís de nuevo. Sin marcar, siguen como están.">
                {conOtra === 1 ? 'Pasar también el ejercicio que va de otra forma' : `Pasar también los ${conOtra} ejercicios que van de otra forma`}
              </Casilla>
            ) : intensidad !== intensidadDeAntes && esLaMismaMedida(intensidad, intensidadDeAntes) ? (
              <p className="be-nota" role="status">
                Lo escrito pasa solo a {FORMAS[intensidad].nombre}: es la misma medida.
              </p>
            ) : null}
          </fieldset>
          <div>
            <p className="be-mesaent-rotulo">A cuánto se redondean las cargas</p>
            <Segmento etiqueta="A cuánto se redondean las cargas" valor={String(p.loadRounding ?? REDONDEO_POR_OMISION)} opciones={REDONDEOS_DE_LAS_CARGAS.map((r) => ({ valor: String(r), texto: DEL_REDONDEO(r) }))} alElegir={(v) => setP((x) => ({ ...x, loadRounding: REDONDEOS_DE_LAS_CARGAS.find((r) => String(r) === v) ?? REDONDEO_POR_OMISION }))} />
            <p className="be-nota">Las que salen de un porcentaje o del 1RM.{(p.loadRounding ?? REDONDEO_POR_OMISION) === 'AUTO' ? ' Máquina, de a 5; barra, de a 2,5; por debajo de 40 kg, de a 1.' : ''}</p>
          </div>
          <fieldset className="be-mesaent-preguntas">
            <legend>Qué se le pregunta al registrar</legend>
            <Casilla
              marcada={p.askSetEffort ?? porLosRegistros}
              alCambiar={(v) => setP((x) => ({ ...x, askSetEffort: v }))}
              detalle={porLosRegistros ? DE_LA_SERIE.porLosRegistros : DE_LA_SERIE.opcionExplicada(notacion ?? estado.notacion)}
            >
              El esfuerzo de cada serie
            </Casilla>
            <Casilla
              marcada={p.askSessionEffort === true}
              alCambiar={(v) =>
                setP(({ askSessionEffort: _antes, ...x }) => (v ? { ...x, askSessionEffort: true } : x))
              }
              detalle={DE_LA_SESION.opcionExplicadaEn(notacion)}
            >
              El esfuerzo de la sesión, al terminar
            </Casilla>
          </fieldset>
        </div>
      </form>
    </Ventana>
  );
}
