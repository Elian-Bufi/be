'use client';

/**
 * La tapa de una plantilla de entrenamiento: qué trabaja, sin abrirla. A la izquierda, el cuerpo con los músculos de la
 * semana; al lado, qué se trabaja cada día; abajo, el nombre, cuántas sesiones y series tiene y cuánto lleva.
 *
 * El nombre es el enlace y toda la tapa lo abre; la estrella va aparte. El dibujo se dice en palabras para el lector de
 * pantalla (`trabajoEnPalabras`). Mientras el detalle no llegó, el lugar del dibujo ya está: la lista no salta.
 */
import type { PlantillaDeBeApi, ResumenDePlantillaDeEntrenamiento, ResumenDePreparacionDePlantilla } from '@be/domain';
import { useId, useMemo, useState, type ReactNode, type Ref } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { diaSinElAnioEnCurso } from '../../../lib/formato';
import { useALaVista } from '../../../lib/medios';
import isotipo from '../../../marca/isotipo-96.png';
import { useDetalleDeLaPlantilla, useDetalleDeLaPreparacion, useLosEjercicios, type LosEjercicios, type SesionPerdida } from '../datos/plantillas';
import { Cuerpo, type NivelesPorZona } from '../piezas/cuerpo';
import { Estrella } from '../piezas/dibujos';
import { MatrizDeLaSemana } from '../piezas/matriz';
import {
  distribucionDeLaSemana,
  ejerciciosDe,
  enSesiones,
  leerPlantilla,
  leerPlantillaDeBe,
  matrizDeLaSemana,
  nivelDeLaSemana,
  nivelDelDia,
  renglonDeLaTapa,
  semanaDeLaTapa,
  trabajoEnPalabras,
  type PlantillaLeida,
  type SemanaLeida,
  type ZonasDeLosEjercicios,
} from './lectura';

/** El color de cada músculo: con toda la semana o, si se mira un día, con el de ese día. */
export function nivelesDelCuerpo(semana: SemanaLeida, zonas: ZonasDeLosEjercicios, dia: number | null = null): NivelesPorZona {
  const sesiones = dia === null ? semana.sesiones : semana.sesiones.slice(dia, dia + 1);
  const nivel = dia === null ? nivelDeLaSemana : nivelDelDia;
  return new Map(distribucionDeLaSemana(sesiones, zonas).zonas.map((z) => [z.zoneId, nivel(z.series)]));
}

/** El cuerpo y la matriz de una semana, juntos: pasar por un día muestra ese día en el cuerpo. */
function QueTrabaja({ semana, ejercicios, sello }: { semana: SemanaLeida; ejercicios: LosEjercicios; sello: ReactNode }) {
  const [dia, setDia] = useState<number | null>(null);
  const filas = useMemo(() => matrizDeLaSemana(semana, ejercicios.zonas), [semana, ejercicios.zonas]);
  const niveles = useMemo(() => nivelesDelCuerpo(semana, ejercicios.zonas, dia), [semana, ejercicios.zonas, dia]);
  return (
    <>
      <Cuerpo niveles={niveles} />
      <span className="be-tapa__al-lado">
        {sello}
        <MatrizDeLaSemana filas={filas} dia={dia} alMirarUnDia={setDia} />
      </span>
    </>
  );
}

export function SelloDeQuien({ de, retirada = false }: { de: 'BE' | 'TUYA'; retirada?: boolean }) {
  return (
    <span className="be-sello">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {de === 'BE' ? <img src={isotipo.src} width={18} height={18} alt="" /> : null}
      {de === 'BE' ? 'De BE' : retirada ? 'Retirada' : 'Tuya'}
    </span>
  );
}

export function BotonDeFavorita({ nombre, favorita, alAlternar, className = '' }: { nombre: string; favorita: boolean; alAlternar: () => void; className?: string }) {
  return (
    <button type="button" className={`be-favorita ${className}`} aria-pressed={favorita} aria-label={`Favorita: ${nombre}`} onClick={alAlternar}>
      <Estrella tamano={19} />
    </button>
  );
}

interface PropsDeUnaTapa {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly href: string;
  readonly favorita: boolean;
  readonly alAlternar: () => void;
}

/** Una tuya: el detalle se pide recién cuando la tapa está por verse. */
export function TapaPropia({
  token,
  sesionPerdida,
  plantilla,
  preparacion,
  ...resto
}: PropsDeUnaTapa & { plantilla: ResumenDePlantillaDeEntrenamiento; /** Sus cambios sin terminar, si los hay. */ preparacion: ResumenDePreparacionDePlantilla | null }) {
  const { ref, aLaVista } = useALaVista<HTMLLIElement>(true);
  const { lectura, releer } = useDetalleDeLaPlantilla(token, aLaVista ? plantilla : null, sesionPerdida);
  const leida = useMemo(() => (lectura.tipo === 'lista' ? leerPlantilla(lectura.valor) : null), [lectura]);
  const ejercicios = useLosEjercicios(token, useMemo(() => (leida ? ejerciciosDe([leida]) : []), [leida]), sesionPerdida);
  return (
    <Tapa
      {...resto}
      referencia={ref}
      de="TUYA"
      nombre={plantilla.name}
      retirada={plantilla.state === 'ARCHIVED'}
      leida={leida}
      ejercicios={ejercicios}
      falla={lectura.tipo === 'falla' ? releer : null}
      renglon={leida ? renglonDeLaTapa(leida) : enSesiones(plantilla.sessionCount)}
      aviso={preparacion ? `Con cambios sin terminar, del ${diaSinElAnioEnCurso(preparacion.updatedAt)}` : null}
    />
  );
}

/** Una de BE: ya vino entera con la lista. */
export function TapaDeBe({ token, sesionPerdida, plantilla, ...resto }: PropsDeUnaTapa & { plantilla: PlantillaDeBeApi }) {
  const leida = useMemo(() => leerPlantillaDeBe(plantilla), [plantilla]);
  const ejercicios = useLosEjercicios(token, useMemo(() => ejerciciosDe([leida]), [leida]), sesionPerdida);
  return <Tapa {...resto} de="BE" nombre={plantilla.name} retirada={false} leida={leida} ejercicios={ejercicios} falla={null} renglon={renglonDeLaTapa(leida)} aviso={null} />;
}

function Tapa({
  referencia,
  de,
  nombre,
  retirada,
  leida,
  ejercicios,
  falla,
  renglon,
  aviso,
  href,
  favorita,
  alAlternar,
}: Omit<PropsDeUnaTapa, 'token' | 'sesionPerdida'> & {
  referencia?: Ref<HTMLLIElement>;
  de: 'BE' | 'TUYA';
  nombre: string;
  retirada: boolean;
  leida: PlantillaLeida | null;
  ejercicios: LosEjercicios;
  /** Cómo volver a pedir el detalle, si no se pudo leer. */
  falla: (() => void) | null;
  renglon: string;
  aviso: string | null;
}) {
  const id = useId();
  const semana = leida ? semanaDeLaTapa(leida) : null;
  const conDibujo = semana && semana.sesiones.length > 0 && ejercicios.estado !== 'cargando';
  const sello = <SelloDeQuien de={de} retirada={retirada} />;
  return (
    <li ref={referencia} className={`be-tapa${retirada ? ' be-tapa--retirada' : ''}`} data-tapa>
      <div className="be-tapa__dibujo">
        {conDibujo ? (
          <QueTrabaja semana={semana} ejercicios={ejercicios} sello={sello} />
        ) : (
          <EsperaDelDibujo sello={sello} quieto={!!falla || ejercicios.estado === 'falla' || semana?.sesiones.length === 0}>
            {falla || ejercicios.estado === 'falla' ? <NoSeLeyo reintentar={falla ?? ejercicios.releer} /> : null}
          </EsperaDelDibujo>
        )}
      </div>
      <h3 className="be-tapa__nombre">
        <Enlace href={href} className="be-tapa__enlace" aria-describedby={`${id}-renglon ${id}-trabajo`}>
          {nombre}
        </Enlace>
      </h3>
      <p id={`${id}-renglon`} className="be-tapa__renglon">
        {renglon}
      </p>
      <BotonDeFavorita nombre={nombre} favorita={favorita} alAlternar={alAlternar} />
      {aviso ? (
        <p className="be-tapa__aviso">
          <Icono nombre="borrador" tamano={15} />
          {aviso}
        </p>
      ) : null}
      <p id={`${id}-trabajo`} className="visualmente-oculto">
        {de === 'BE' ? 'Plantilla de BE.' : retirada ? 'Tuya, retirada.' : 'Tuya.'}
        {conDibujo ? ` ${trabajoEnPalabras(semana, ejercicios.zonas)}` : ''}
      </p>
    </li>
  );
}

function NoSeLeyo({ reintentar }: { reintentar: () => void }) {
  return (
    <span className="be-tapa__falla">
      No se pudo leer.
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={reintentar}>
        Reintentar
      </button>
    </span>
  );
}

/** El lugar del dibujo mientras se lee: el cuerpo sin pintar y las filas, sin un solo valor. quieto: no hay nada que esperar. */
export function EsperaDelDibujo({ sello = null, quieto = false, children }: { sello?: ReactNode; quieto?: boolean; children?: ReactNode }) {
  return (
    <>
      <Cuerpo niveles={SIN_NIVELES} className="be-cuerpo--espera" />
      <span className="be-tapa__al-lado">
        {sello}
        {quieto ? (
          children
        ) : (
          <span className="be-tapa__espera" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <i key={i} className="be-espera" />
            ))}
          </span>
        )}
      </span>
    </>
  );
}
const SIN_NIVELES: NivelesPorZona = new Map();

/**
 * Una nueva que quedó sin terminar: todavía no es una plantilla, y se ve. Muestra lo que ya tiene cargado; si no se pudo
 * leer, el cuerpo queda sin pintar y se abre igual.
 */
export function TapaSinTerminar({ token, sesionPerdida, preparacion, href }: { token: string; sesionPerdida: SesionPerdida; preparacion: ResumenDePreparacionDePlantilla; href: string }) {
  const id = useId();
  const { ref, aLaVista } = useALaVista<HTMLLIElement>(true);
  const { lectura } = useDetalleDeLaPreparacion(token, aLaVista ? preparacion : null, sesionPerdida);
  const leida = useMemo(() => (lectura.tipo === 'lista' ? leerPlantilla(lectura.valor) : null), [lectura]);
  const ejercicios = useLosEjercicios(token, useMemo(() => (leida ? ejerciciosDe([leida]) : []), [leida]), sesionPerdida);
  const semana = leida ? semanaDeLaTapa(leida) : null;
  const sinEjercicios = !!leida && ejerciciosDe([leida]).length === 0;
  const conDibujo = semana && !sinEjercicios && ejercicios.estado === 'lista';
  const sello = <span className="be-sello">Sin terminar</span>;
  return (
    <li ref={ref} className="be-tapa be-tapa--sin-terminar" data-tapa>
      <div className="be-tapa__dibujo">
        {conDibujo ? (
          <QueTrabaja semana={semana} ejercicios={ejercicios} sello={sello} />
        ) : (
          <EsperaDelDibujo sello={sello} quieto={sinEjercicios || lectura.tipo === 'falla' || ejercicios.estado === 'falla'}>
            {sinEjercicios ? <span className="be-nota">Todavía sin ejercicios.</span> : null}
          </EsperaDelDibujo>
        )}
      </div>
      <h3 className="be-tapa__nombre">
        <Enlace href={href} className="be-tapa__enlace" aria-describedby={`${id}-renglon ${id}-trabajo`}>
          {preparacion.name.trim() || 'Sin nombre'}
        </Enlace>
      </h3>
      <p id={`${id}-renglon`} className="be-tapa__renglon">
        {enSesiones(preparacion.sessionCount)} · del {diaSinElAnioEnCurso(preparacion.updatedAt)}
      </p>
      <p id={`${id}-trabajo`} className="visualmente-oculto">
        Sin terminar: todavía no se puede usar con nadie.{conDibujo ? ` ${trabajoEnPalabras(semana, ejercicios.zonas)}` : ''}
      </p>
      <span className="be-boton be-boton--secundario be-boton--compacto be-tapa__retomar" aria-hidden="true">
        Retomar
      </span>
    </li>
  );
}
