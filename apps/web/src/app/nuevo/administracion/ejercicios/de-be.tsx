'use client';

/**
 * Un ejercicio de BE, al costado de la lista: su foto con de quién es, qué músculos trabaja, cómo se clasifica y su historia.
 * - **Dar de baja no borra:** deja de ofrecerse, y los planes y las sesiones que lo usan lo siguen mostrando. Se dice antes de hacerlo.
 * - Dado de baja no se cambia: primero se vuelve a dar de alta.
 */
import {
  COPY_EJERCICIOS_EN_ADMINISTRACION as C,
  COPY_EJERCICIOS_PROPIOS,
  ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN,
  NOMBRE_DE_LAS_ARTICULACIONES,
  NOMBRE_DEL_EQUIPAMIENTO,
  NOMBRE_DEL_GRUPO_MUSCULAR,
  NOMBRE_DEL_PATRON,
  type EjercicioDeAdministracion,
} from '@be/domain';
import { useState } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { dia } from '../../../../lib/formato';
import { useEjercicioDeBe } from '../../datos/administracion';
import { textoDelPorQue } from '../../datos/usar-estante';
import { VentanaDeLaImagen, VentanaSinLaImagen } from '../../ejercicios/imagen';
import { Falla } from '../../piezas/falla';
import { FotoDelEjercicio } from '../../piezas/foto';
import { NoEsta } from '../../piezas/no-esta';
import { Novedad } from '../../piezas/novedad';
import { Dato, Parte } from '../../piezas/parte';
import { SusMusculos } from '../../piezas/sus-musculos';
import { Ventana } from '../../piezas/ventana';
import { porPapel } from '../../plantillas/habituales/lectura';
import { DarDeBaja, useDarDeAlta } from '../disponibilidad';
import { BotonQueManda } from '../piezas';
import { EJERCICIOS } from '../secciones';
import { EscribirEjercicio } from './escribir';
import { conSuFoto, nadaQuePerder } from './su-foto';
import { useSuImagenDeBe } from './su-imagen';

type Encima = 'editar' | 'baja' | 'imagen' | 'sin-imagen';

export function EjercicioDeBeAbierto({ id, alCerrar }: { id: string; alCerrar: () => void }) {
  const { lectura, releer } = useEjercicioDeBe(id);
  const [encima, setEncima] = useState<Encima | null>(null);
  const [quedo, setQuedo] = useState<string | null>(null);
  const e = lectura.tipo === 'lista' ? lectura.valor : null;
  const alta = useDarDeAlta({
    mandar: (token, clave) => apiAdministrativa.disponibilidadDeEjercicioDeTodos(token, id, { expectedVersion: e?.version ?? '', decision: 'REINSTATE' }, clave),
    que: [id, e?.version],
    repetido: { codigo: 'NAME_ALREADY_IN_CATALOG', dice: C.errores.nombreRepetidoAlReactivar },
    alQuedar: () => setQuedo(e ? C.hecho.reactivado(e.name) : null),
  });
  if (lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA') return <NoEsta que="ese ejercicio" puedeSer="que la dirección esté cortada" todos={EJERCICIOS} reintentar={null} alCerrar={alCerrar} />;
  const hecho = (dice: string) => {
    setEncima(null);
    setQuedo(dice);
  };
  const cerrarLoDeEncima = () => setEncima(null);
  return (
    <>
      <Ventana
        titulo={e?.name ?? 'Ejercicio'}
        bajada={e ? `${C.origen[e.origin]}${e.available ? '' : ` · ${C.dadoDeBaja}`}` : null}
        ancho="cajon"
        queMuestra={id}
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          e === null ? null : e.available ? (
            <>
              <button type="button" className="be-boton be-boton--secundario be-admin-corta" aria-haspopup="dialog" onClick={() => setEncima('baja')}>
                {C.baja.dar}
              </button>
              <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setEncima('editar')}>
                {C.editar}
              </button>
            </>
          ) : (
            <BotonQueManda dice={C.baja.reactivar} mandandoDice={C.formulario.guardando} mandando={alta.mandando} alTocar={alta.dar} />
          )
        }
      >
        <Novedad dice={quedo} />
        {alta.falla ? <Falla texto={alta.falla} /> : null}
        {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'ese ejercicio')} reintentar={() => releer(true)} /> : null}
        {lectura.tipo === 'lista' && lectura.sinActualizar ? <Falla texto="No se pudo actualizar: puede haber cambiado." reintentar={() => releer(true)} /> : null}
        {e ? <LoQueSeSabe ejercicio={e} releer={() => releer(true)} alAbrir={setEncima} /> : lectura.tipo === 'cargando' ? <span className="be-espera be-admin-que-viene" /> : null}
      </Ventana>
      {e && encima === 'editar' ? <EscribirEjercicio ejercicio={e} alCerrar={cerrarLoDeEncima} alGuardar={(b) => hecho(C.hecho.guardado(b.name))} /> : null}
      {e && (encima === 'imagen' || encima === 'sin-imagen') ? <SuImagen ejercicio={e} que={encima} alGuardar={() => hecho(encima === 'imagen' ? 'La imagen quedó guardada.' : 'La imagen se retiró.')} alCerrar={cerrarLoDeEncima} /> : null}
      {e && encima === 'baja' ? (
        <DarDeBaja
          pregunta={C.baja.pregunta(e.name)}
          conMotivo={false}
          quePasa={[C.baja.explicacion]}
          mandar={(_, mandar) => {
            const pedido = { expectedVersion: e.version, decision: 'RETIRE' as const };
            return mandar([id, pedido], (token, clave) => apiAdministrativa.disponibilidadDeEjercicioDeTodos(token, id, pedido, clave));
          }}
          alCerrar={cerrarLoDeEncima}
          alQuedar={() => hecho(C.hecho.dadoDeBaja(e.name))}
        />
      ) : null}
    </>
  );
}

function SuImagen({ ejercicio: e, que, alGuardar, alCerrar }: { ejercicio: EjercicioDeAdministracion; que: 'imagen' | 'sin-imagen'; alGuardar: () => void; alCerrar: () => void }) {
  const { poner, retirar, ...resto } = useSuImagenDeBe(e);
  const comunes = { ...resto, nombre: e.name, alGuardar, alCerrar };
  return que === 'imagen' ? <VentanaDeLaImagen {...comunes} poner={poner} tiene={e.image !== null} /> : <VentanaSinLaImagen {...comunes} retirar={retirar} />;
}

/** «Ilustración propia · Ana Ruiz · Uso dentro de BE. Revisada.» */
function deLaImagen(i: NonNullable<EjercicioDeAdministracion['image']>): string {
  const enQueTerminos = i.license.kind === 'EXTERNAL' ? i.license.label : i.license.usage;
  return `${[ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN[i.provenance], i.authorship, enQueTerminos].filter(Boolean).join(' · ').replace(/\.$/, '')}. ${i.technicalReview === 'REVIEWED_BY_PROFESSIONAL' ? 'Revisada.' : 'Todavía sin revisar.'}`;
}

function LoQueSeSabe({ ejercicio: e, releer, alAbrir }: { ejercicio: EjercicioDeAdministracion; releer: () => void; alAbrir: (que: Encima) => void }) {
  const papeles = porPapel(e.muscleZones);
  const c = e.classification;
  const historia = e.history ?? [];
  return (
    <>
      <figure className="be-un-ejercicio__foto">
        <FotoDelEjercicio token="" sesionPerdida={nadaQuePerder} ficha={conSuFoto(e, releer)} variante="large" enSuFicha />
        <figcaption className="be-nota">{e.image ? deLaImagen(e.image) : 'Todavía no tiene foto: en los planes va un dibujo en su lugar.'}</figcaption>
      </figure>
      {e.available ? (
        <div className="be-abierto__acciones">
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir('imagen')}>
            {e.image ? COPY_EJERCICIOS_PROPIOS.cambiarImagen : COPY_EJERCICIOS_PROPIOS.agregarImagen}
          </button>
          {e.image ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir('sin-imagen')}>
              {COPY_EJERCICIOS_PROPIOS.retirarImagen}
            </button>
          ) : null}
        </div>
      ) : null}
      <Parte titulo="Qué músculos trabaja">{e.muscleZones.length > 0 ? <SusMusculos {...papeles} /> : <p className="be-nota">Sin cargar: sus series no suman en las cuentas por músculo.</p>}</Parte>
      <Parte titulo="Cómo se clasifica">
        <dl className="be-datos">
          <Dato nombre="Movimiento" valor={c.movementPattern ? NOMBRE_DEL_PATRON[c.movementPattern] : null} />
          <Dato nombre="Con qué se hace" valor={c.equipment.length > 0 ? c.equipment.map((x) => NOMBRE_DEL_EQUIPAMIENTO[x]).join(', ') : null} />
          <Dato nombre="Articulaciones" valor={c.joints ? NOMBRE_DE_LAS_ARTICULACIONES[c.joints] : null} />
          <Dato nombre="Grupo muscular" valor={c.muscleGroup ? NOMBRE_DEL_GRUPO_MUSCULAR[c.muscleGroup] : null} />
          <Dato nombre={C.formulario.alternativos} valor={e.alternativeNames.length > 0 ? e.alternativeNames.map((n) => (n.region ? `${n.name} (${n.region})` : n.name)).join(' · ') : null} falta="Ninguno" />
        </dl>
      </Parte>
      <Parte titulo={C.historia.titulo}>
        {historia.length === 0 ? (
          <p className="be-nota">{C.historia.sinHistoria}</p>
        ) : (
          <ol className="be-admin-historia">
            {historia.map((h, i) => (
              <li key={`${h.recordedAt}-${i}`}>
                <p>
                  {C.historia.cambio[h.change]}
                  {h.detail ? `: «${h.detail}»` : ''}
                </p>
                <p className="be-nota">
                  {dia(h.recordedAt)} · {h.administratorName ?? C.historia.quien[h.actor]}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Parte>
    </>
  );
}
