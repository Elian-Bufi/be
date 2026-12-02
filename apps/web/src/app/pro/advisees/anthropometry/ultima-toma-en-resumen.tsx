'use client';

/**
 * RR-07 y RR-33 (WP-RESUMEN-Y-REVISIONES): «Última toma» en el Resumen de Nutrición. Una sola pieza, en su archivo, que
 * se monta en `nutrition/resumen.tsx` con el token, la persona y `sesionPerdida`.
 *
 * Lee **una sola vez** el cuerpo del contexto (API-CTX-02), y es el servidor el que decide qué ve quien mira:
 * - **con acceso a Antropometría** (`OWN_AREA`): la silueta de la última toma frente a la anterior (RR-30), con el peso y
 *   las masas debajo, y los enlaces a Evolución y a la lámina;
 * - **con el resumen compartido** (`SHARED_SUMMARY`, un nutricionista que no mide; DL-176): un renglón con el peso y las
 *   masas en kilos, con su método, sin la figura (las masas no tienen un sitio en el cuerpo) y sin enlaces a un área que
 *   no lleva. El servidor no manda pliegues ni perímetros, y esta pieza no pide ningún otro detalle: ni plegado;
 * - **sin acceso** (el 404 neutral): nada, ni el título.
 * Cada lectura queda en «Quién miró», como la del panel «Contexto › Cuerpo».
 *
 * Ubica, no califica: los valores con su unidad y su clase; la diferencia, con su signo, solo en la silueta.
 */
import { COPY_CONTEXTO, fechaCivil, type CuerpoDelContextoResponse } from '@be/domain';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { ErrorConReintento } from '../../../../components/estados';
import { Icono } from '../../../../components/icono';
import { api, type Resultado } from '../../../../lib/api';
import { dia } from '../../../../lib/formato';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { conVolver, useRetornoALaFicha } from '../retorno-y-preparacion';
import { renglonDelPesoYLasMasas, tomasDelCuerpo, type ParteDelRenglon } from './silueta-de-las-tomas';
import { hrefDeAntropometriaDesdeUnArea, SiluetaDeLasTomas } from './silueta-de-las-tomas-en-pantalla';

/** La zona de los días civiles del período de Evolución: la de la ficha. */
const ZONA = 'America/Argentina/Buenos_Aires';

type Datos = CuerpoDelContextoResponse['data'];
type Lectura = { readonly tipo: 'cargando' } | { readonly tipo: 'listo'; readonly datos: Datos } | { readonly tipo: 'sin-acceso' } | { readonly tipo: 'error' };

export interface PropsDeLaUltimaToma {
  readonly token: string;
  readonly asesoradoId: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}

/**
 * Quien la monta puede saber cuándo terminó la lectura (con lo que sea): el recorrido guiado del Resumen de Nutrición
 * espera a saber si esta parte está antes de calcular sus pasos (la presentación de la primera vez, Dirección 1/12).
 * Recibe lo leído (`null` sin acceso o con una falla): «Qué cambió esta semana» toma de ahí el peso de los g/kg, sin
 * pedirlo de nuevo.
 */
export const AlLeerLaUltimaToma = createContext<((datos: Datos | null) => void) | null>(null);

export function UltimaTomaEnElResumen({ token, asesoradoId, sesionPerdida }: PropsDeLaUltimaToma) {
  const alLeer = useContext(AlLeerLaUltimaToma);
  const id = useId();
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  // Una respuesta que llega después de un pedido más nuevo no lo pisa.
  const turno = useRef(0);
  const leer = useCallback(async () => {
    const este = ++turno.current;
    setLectura({ tipo: 'cargando' });
    const r = await api.cuerpoDelContexto(token, asesoradoId);
    if (este !== turno.current || sesionPerdida(r)) return;
    if (r.ok) setLectura({ tipo: 'listo', datos: r.datos.data });
    else setLectura(r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? { tipo: 'sin-acceso' } : { tipo: 'error' });
  }, [token, asesoradoId, sesionPerdida]);
  useEffect(() => {
    void leer();
  }, [leer]);
  useEffect(() => {
    if (lectura.tipo !== 'cargando') alLeer?.(lectura.tipo === 'listo' ? lectura.datos : null);
  }, [lectura, alLeer]);

  // Mientras se lee, y sin acceso, nada: el título no aparece para irse después.
  if (lectura.tipo === 'cargando' || lectura.tipo === 'sin-acceso') return null;
  return (
    <section className="seccion ultima-toma" aria-labelledby={`${id}-titulo`} data-ultima-toma={lectura.tipo === 'listo' ? lectura.datos.access : 'error'} data-recorrido="ultima-toma">
      <h2 id={`${id}-titulo`}>Última toma</h2>
      {lectura.tipo === 'error' ? <ErrorConReintento mensaje="No pudimos leer la última toma." onReintentar={() => void leer()} /> : <Contenido datos={lectura.datos} asesoradoId={asesoradoId} />}
    </section>
  );
}

function Contenido({ datos, asesoradoId }: { datos: Datos; asesoradoId: string }) {
  const { delProfesional } = useNombres();
  const retorno = useRetornoALaFicha(asesoradoId);
  const renglon = renglonDelPesoYLasMasas(datos);
  if (!datos.latest) return <p className="nota">{COPY_CONTEXTO.sinTomas}</p>;

  if (datos.access === 'SHARED_SUMMARY') {
    return (
      <div className="ultima-toma__compartida">
        <p className="nota">{COPY_CONTEXTO.cuerpoCompartido(delProfesional(datos.latest.author))}</p>
        <p className="ultima-toma__fecha">
          Última toma: <strong>{dia(datos.latest.occurredAt)}</strong>
        </p>
        {renglon.length > 0 ? <RenglonDelPesoYLasMasas partes={renglon} /> : <p className="nota">Esa toma no tiene el peso ni masas en kilos.</p>}
      </div>
    );
  }

  const href = hrefDeAntropometriaDesdeUnArea(asesoradoId, (h) => conVolver(h, retorno.valor));
  const tomas = tomasDelCuerpo(
    datos,
    (instante) => fechaCivil(instante, ZONA),
    (instante) => dia(instante),
  );
  const pesoYMasas = renglon.length > 0 ? <RenglonDelPesoYLasMasas partes={renglon} /> : null;
  if (!tomas) {
    // Una toma sin perímetros ni pliegues: el peso y las masas, y la evolución.
    return (
      <div className="ultima-toma__sin-sitios">
        <p className="ultima-toma__fecha">
          Última toma: <strong>{dia(datos.latest.occurredAt)}</strong>
        </p>
        {pesoYMasas ?? <p className="nota">Esa toma no tiene medidas para ubicar en el cuerpo.</p>}
        <p>
          <Enlace className="boton boton--quieto boton--compacto" href={href('evolucion', {})}>
            <Icono nombre="analizar" tamano={15} />
            Ver la evolución
          </Enlace>
        </p>
      </div>
    );
  }
  return <SiluetaDeLasTomas ultima={tomas.ultima} anterior={tomas.anterior} href={href} pie={pesoYMasas} />;
}

/** El peso y las masas de la última toma, en un renglón: cada una con su método (en el nombre) y su clase de dato. */
function RenglonDelPesoYLasMasas({ partes }: { partes: readonly ParteDelRenglon[] }) {
  return (
    <ul className="renglon-del-cuerpo" aria-label="Peso y masas de la última toma">
      {partes.map((p) => (
        <li key={p.clave} data-metrica={p.clave}>
          <span className="renglon-del-cuerpo__nombre">{p.nombre}</span>
          <strong className="cifra">{p.valor}</strong>
          {p.clase ? <span className="renglon-del-cuerpo__clase">{p.clase}</span> : null}
        </li>
      ))}
    </ul>
  );
}
