'use client';

/**
 * La navegación de la consola de Administración, en la barra (Dirección, 30/11: Elián no encontraba «Recuperar el
 * acceso», tapado en el menú «Cuenta»). El mismo lenguaje que la barra del espacio profesional (`components/navegacion.tsx`):
 * los lugares en el encabezado, con la sección actual subrayada en el cian y dicha con `aria-current`.
 * - **Cuatro grupos** (`secciones.ts`): «Personas y acceso», «Profesionales» y «Catálogo de BE» abren su lista, con el
 *   nombre y una nota de cada sección, como las opciones del menú de la cuenta; «Tu acceso» tiene una sola, «Seguridad»,
 *   y va como enlace directo.
 * - **Siempre a la vista con la sesión abierta.** Sin el segundo factor vigente, las secciones se ven pero no se abren
 *   (no son enlaces), y la barra dice qué hacer con el enlace al paso (`AvisoDeSeccionesCerradas`). Mostrar u ocultar no
 *   autoriza nada: la API lo exige en cada operación.
 * - **En angosto se pliega** en un solo botón, «Secciones», que dice dónde se está y abre todos los grupos.
 * - **Con el teclado:** cada grupo es un botón con `aria-expanded`; Escape cierra y devuelve el foco al botón; salir con
 *   Tab o tocar fuera, también.
 */
import { COPY_ADMINISTRACION, SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO } from '@be/domain';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { Icono } from '../../components/icono';
import { useAdministracion } from '../../lib/sesion-administrativa';
import {
  COPY_NAVEGACION_ADMINISTRATIVA as N,
  gruposDeAdministracion,
  ID_DEL_PASO_DEL_ACCESO,
  irAPedidosProfesionales,
  pedirIncorporar,
  seccionActual,
  seccionesAbiertas,
  type ClaveDeGrupo,
  type SeccionAdministrativa,
} from './secciones';

const C = COPY_ADMINISTRACION.consola;
const GRUPOS = gruposDeAdministracion(SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO);

/** Qué está abierto: un grupo (en ancho), toda la navegación (en angosto) o nada. */
type Abierto = ClaveDeGrupo | 'todo' | null;

export function NavegacionAdministrativa() {
  const id = useId();
  const ruta = usePathname();
  const { sesion } = useAdministracion();
  const raiz = useRef<HTMLElement>(null);
  const [abierto, setAbierto] = useState<Abierto>(null);
  const botones = useRef(new Map<Abierto, HTMLButtonElement | null>());

  useEffect(() => {
    setAbierto(null);
  }, [ruta]);

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      botones.current.get(abierto)?.focus();
      setAbierto(null);
    };
    const alTocar = (e: PointerEvent) => {
      if (raiz.current && e.target instanceof Node && !raiz.current.contains(e.target)) setAbierto(null);
    };
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('pointerdown', alTocar);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.removeEventListener('pointerdown', alTocar);
    };
  }, [abierto]);

  if (!sesion) return null;
  const abiertas = seccionesAbiertas(sesion.segundoFactor.state);
  const actual = seccionActual(GRUPOS, ruta);
  const nombreActual = actual ? GRUPOS.flatMap((g) => g.secciones).find((s) => s.clave === actual.clave)?.texto : null;
  const alternar = (a: Exclude<Abierto, null>) => setAbierto((antes) => (antes === a ? null : a));
  const registrar = (a: Exclude<Abierto, null>) => (b: HTMLButtonElement | null) => {
    botones.current.set(a, b);
  };

  return (
    <nav
      ref={raiz}
      aria-label={C.navegacion}
      className="navegacion navegacion-administrativa"
      onBlur={(e) => {
        if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setAbierto(null);
      }}
    >
      {/* En ancho: los grupos, cada uno con su lista; «Tu acceso», que tiene una sola sección, es un enlace directo. */}
      <ul className="navegacion-administrativa__grupos">
        {GRUPOS.map((g) => {
          if (g.secciones.length === 1) {
            const s = g.secciones[0] as SeccionAdministrativa;
            const como = actual?.clave === s.clave ? actual.como : undefined;
            return (
              <li key={g.clave}>
                {abiertas ? (
                  <Link href={s.href} aria-current={como}>
                    {s.texto}
                  </Link>
                ) : (
                  <span className="navegacion-administrativa__cerrada" aria-disabled="true">
                    <Icono nombre="candado" tamano={15} />
                    {s.texto}
                    <span className="visualmente-oculto">, {N.seAbreConElSegundoFactor}</span>
                  </span>
                )}
              </li>
            );
          }
          const estaAbierto = abierto === g.clave;
          const panel = `${id}-${g.clave}`;
          return (
            <li key={g.clave} className="navegacion-administrativa__grupo">
              <button
                ref={registrar(g.clave)}
                type="button"
                className="navegacion-administrativa__disparador"
                aria-expanded={estaAbierto}
                aria-controls={panel}
                aria-current={actual?.grupo === g.clave ? 'true' : undefined}
                onClick={() => alternar(g.clave)}
              >
                {g.titulo}
                <Icono nombre={estaAbierto ? 'arriba' : 'abajo'} tamano={15} />
              </button>
              {estaAbierto ? (
                <div id={panel} className="navegacion-administrativa__panel">
                  {abiertas ? null : <SeccionesCerradas />}
                  <ListaDeSecciones secciones={g.secciones} abiertas={abiertas} actual={actual} alIr={() => setAbierto(null)} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {/* En angosto: un solo botón, que dice dónde se está, con todos los grupos adentro. */}
      <div className="navegacion-administrativa__plegada">
        <button
          ref={registrar('todo')}
          type="button"
          className="navegacion-administrativa__disparador navegacion-administrativa__secciones"
          aria-expanded={abierto === 'todo'}
          aria-controls={`${id}-todo`}
          onClick={() => alternar('todo')}
        >
          <Icono nombre="menu" tamano={18} />
          <span className="navegacion-administrativa__secciones-texto">
            {N.secciones}
            {nombreActual ? <span className="navegacion-administrativa__donde">{nombreActual}</span> : null}
          </span>
          <Icono nombre={abierto === 'todo' ? 'arriba' : 'abajo'} tamano={15} />
        </button>
        {abierto === 'todo' ? (
          <div id={`${id}-todo`} className="navegacion-administrativa__panel navegacion-administrativa__panel--todo">
            {abiertas ? null : <SeccionesCerradas />}
            {GRUPOS.map((g) => (
              <div key={g.clave} className="navegacion-administrativa__bloque">
                <p id={`${id}-todo-${g.clave}`} className="navegacion-administrativa__titulo-del-grupo">
                  {g.titulo}
                </p>
                <ListaDeSecciones secciones={g.secciones} abiertas={abiertas} actual={actual} alIr={() => setAbierto(null)} etiquetadaPor={`${id}-todo-${g.clave}`} />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </nav>
  );
}

/** Las secciones de un grupo, como las opciones del menú de la cuenta: el ícono, el nombre y su nota. */
function ListaDeSecciones({
  secciones,
  abiertas,
  actual,
  alIr,
  etiquetadaPor,
}: {
  secciones: readonly SeccionAdministrativa[];
  abiertas: boolean;
  actual: ReturnType<typeof seccionActual>;
  alIr: () => void;
  etiquetadaPor?: string;
}) {
  return (
    <ul className="navegacion-administrativa__lista" aria-labelledby={etiquetadaPor}>
      {secciones.map((s) => {
        const como = actual?.clave === s.clave ? actual.como : undefined;
        const contenido = (
          <span className="navegacion-administrativa__nombre">
            {s.texto}
            <span className="nota">{s.nota}</span>
          </span>
        );
        return (
          <li key={s.clave}>
            {abiertas ? (
              <Link
                href={s.href}
                className="menu-de-cuenta__opcion navegacion-administrativa__opcion"
                aria-current={como}
                onClick={() => {
                  if (s.clave === 'incorporar') pedirIncorporar();
                  if (s.clave === 'pedidos-profesionales') irAPedidosProfesionales();
                  alIr();
                }}
              >
                <Icono nombre={s.icono} />
                {contenido}
              </Link>
            ) : (
              // Sin el segundo factor, no es un enlace: se ve qué hay, pero no se abre.
              <span className="menu-de-cuenta__opcion navegacion-administrativa__opcion" aria-disabled="true">
                <Icono nombre="candado" />
                {contenido}
                <span className="visualmente-oculto">, {N.seAbreConElSegundoFactor}</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Dentro de un grupo abierto, sin el segundo factor: por qué no se abre nada, con el enlace al paso. */
function SeccionesCerradas() {
  return (
    <p className="navegacion-administrativa__cerradas">
      <Icono nombre="candado" tamano={18} />
      <span>
        {N.cerrada} <IrAlPaso />
      </span>
    </p>
  );
}

/**
 * El enlace al paso del segundo factor, que la puerta muestra en el contenido de cualquier pantalla de la consola (el
 * código, la configuración o los códigos por guardar). Lleva el foco a su título.
 */
export function IrAlPaso() {
  return (
    <a
      href={`#${ID_DEL_PASO_DEL_ACCESO}`}
      onClick={(e) => {
        const paso = document.getElementById(ID_DEL_PASO_DEL_ACCESO);
        if (!paso) return;
        e.preventDefault();
        paso.scrollIntoView({ block: 'start' });
        paso.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
      }}
    >
      {N.irAlPaso}
    </a>
  );
}

/** En la barra, a todo el ancho, mientras falte el segundo factor: qué hacer para abrir las secciones. */
export function AvisoDeSeccionesCerradas() {
  const { sesion } = useAdministracion();
  if (!sesion || seccionesAbiertas(sesion.segundoFactor.state)) return null;
  return (
    <p className="encabezado__aviso-administrativo">
      <Icono nombre="candado" tamano={18} />
      <span>
        {N.cerrada} <IrAlPaso />
      </span>
    </p>
  );
}
