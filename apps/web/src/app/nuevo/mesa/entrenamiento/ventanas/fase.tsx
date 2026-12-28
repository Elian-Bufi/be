'use client';

/**
 * Una fase: su nombre, cuántas semanas dura, qué busca y una nota tuya. Desde acá también se copia, se corre de lugar o se quita; lo que
 * se haya escrito en la ventana se aplica junto con eso.
 */
import { semanasDeLaFase, semanasQueSumanLasFases } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { COPY_DESHACER } from '../../../../pro/advisees/training/deshacer-del-editor';
import { anotacionesDeLaFase, conSemanasDeLaFase } from '../../../../pro/advisees/training/fases-del-plan';
import { Campo } from '../../../piezas/campo';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { cabeOtraFase, conLaFase, duplicarFase, moverFase, nombreDeFase, quitarFase, type DatosDeLaFase } from '../cambios';
import { useMesa } from '../contexto';
import { comoSuman, leerSemanas, TOPE_DE_UNA_FASE } from '../semanas';
import type { Hacer } from '../usar-borrador';
import { Semanas } from './semanas';
import type { PropsDeUnaVentana } from './index';

const nuevoId = () => crypto.randomUUID();

export function VentanaDeFase({ fase: n, alCerrar }: PropsDeUnaVentana & { fase: number }) {
  const id = useId();
  const { borrador, cambiar, abrir, persona } = useMesa();
  const { estado } = borrador;
  const b = estado.bloques[n];
  const deAntes: DatosDeLaFase = {
    nombre: b?.label ?? '',
    semanas: semanasDeLaFase(estado.planificacion, b?.blockId),
    busca: b?.purpose ?? null,
    notas: anotacionesDeLaFase(estado.planificacion, b?.blockId),
  };
  const [nombre, setNombre] = useState(deAntes.nombre);
  const [semanas, setSemanas] = useState(deAntes.semanas === null ? '' : String(deAntes.semanas));
  const [busca, setBusca] = useState(deAntes.busca ?? '');
  const [notas, setNotas] = useState(deAntes.notas ?? '');
  const [seIntento, setSeIntento] = useState(false);
  if (!b) return null;

  const cuantas = leerSemanas(semanas, TOPE_DE_UNA_FASE);
  const semanasMal = semanas.trim() !== '' && cuantas === null;
  const datos: DatosDeLaFase = { nombre: nombre.trim(), semanas: cuantas, busca: busca.trim() ? busca : null, notas: notas.trim() ? notas : null };
  const cambio = semanasMal || datos.nombre !== deAntes.nombre || datos.semanas !== deAntes.semanas || datos.busca !== (deAntes.busca?.trim() ? deAntes.busca : null) || datos.notas !== deAntes.notas;
  const seLlama = nombreDeFase(b, n);
  const conEsta = b.blockId ? semanasQueSumanLasFases(conSemanasDeLaFase(estado.planificacion, b.blockId, cuantas), estado.bloques) : 0;

  /** Con lo escrito, y después lo pedido: un solo paso para deshacer. */
  const hacer = (despues: Hacer | null, que?: string, sigue: () => void = alCerrar) => {
    if (!datos.nombre || semanasMal) return setSeIntento(true);
    if (cambio || despues) {
      cambiar((e) => {
        const con = cambio ? conLaFase(e, n, datos, nuevoId) : e;
        return despues ? despues(con) : con;
      }, que ? { que } : {});
    }
    sigue();
  };
  const copiar = () => {
    // Se calcula antes para poder decir si sus días no se copiaron.
    const c = duplicarFase(cambio ? conLaFase(estado, n, datos, nuevoId) : estado, n, nuevoId);
    hacer(() => c, `Sumaste «${c.nombre}», copia de «${datos.nombre}».${c.sinDias ? ' Sus días no se copiaron: sin fechas, las dos fases irían a la vez.' : ''}`);
  };

  return (
    <Ventana
      titulo={`Fase «${seLlama}»`}
      sinGuardar={cambio ? `la fase «${seLlama}»` : null}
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
      <form
        id={id}
        className="be-formulario"
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          hacer(null);
        }}
      >
        <div className="be-mesaent-fase">
          <Campo etiqueta="Nombre" valor={nombre} maximo={120} alCambiar={setNombre} error={seIntento && !datos.nombre ? 'Escribí el nombre de la fase.' : null} />
          <Semanas etiqueta="Semanas" valor={semanas} alCambiar={setSemanas} maximo={TOPE_DE_UNA_FASE} error={seIntento && semanasMal ? `Van de 1 a ${TOPE_DE_UNA_FASE} semanas, en números enteros.` : null} />
        </div>
        <p className="be-nota" role="status">
          {cuantas === null ? (persona ? 'Sin semanas, esta fase y las que siguen no tienen fechas.' : 'Las fechas salen después, en el plan de cada persona.') : (comoSuman(conEsta, estado.planificacion.weeks) ?? (persona ? 'Las fechas de las fases que siguen se acomodan solas.' : ''))}
        </p>
        <Campo etiqueta="Qué busca" opcional valor={busca} maximo={1000} renglones={2} alCambiar={setBusca} ayuda="Lo lee con su plan." />
        {persona ? (
          <Campo
            etiqueta={
              <>
                <Icono nombre="candado" tamano={15} /> Anotación tuya
              </>
            }
            opcional
            valor={notas}
            maximo={2000}
            renglones={2}
            alCambiar={setNotas}
            ayuda="No la ve: ni en la app ni en lo que descarga."
          />
        ) : null}
        <div className="be-mesaent-acciones">
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => hacer(null, undefined, () => abrir({ que: 'progresion', fase: n, ejercicio: null }))}>
            <Icono nombre="rango" tamano={18} />
            Progresión y descarga
          </button>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={!cabeOtraFase(estado)} onClick={copiar}>
            <Icono nombre="duplicar" tamano={18} />
            Duplicarla
          </button>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={n === 0} onClick={() => hacer((e) => moverFase(e, n, n - 1), `Pasaste «${datos.nombre}» al lugar ${n}.`)}>
            <Icono nombre="izquierda" tamano={18} />
            Moverla antes
          </button>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={n === estado.bloques.length - 1} onClick={() => hacer((e) => moverFase(e, n, n + 1), `Pasaste «${datos.nombre}» al lugar ${n + 2}.`)}>
            <Icono nombre="derecha" tamano={18} />
            Moverla después
          </button>
          <button
            type="button"
            className="be-boton be-boton--secundario be-boton--compacto"
            onClick={() => {
              cambiar((e) => quitarFase(e, n), { que: COPY_DESHACER.quitasteLaFase(seLlama) });
              alCerrar();
            }}
          >
            <Icono nombre="cerrar" tamano={18} />
            Quitarla
          </button>
        </div>
      </form>
    </Ventana>
  );
}
