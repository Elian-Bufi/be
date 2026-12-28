'use client';

/**
 * «Tu cuenta», al pie de la barra: lo mismo que el menú «Cuenta» de la versión anterior (`components/menu-de-cuenta.tsx`)
 * —pasar de un entorno a otro, los datos de la cuenta, la guía, la apariencia y cerrar la sesión— y, además, volver a la
 * versión anterior.
 *
 * Es un botón que abre un panel (`aria-expanded`), no un menú de aplicación: adentro hay enlaces, dos opciones y un botón,
 * que se recorren con Tab. Escape lo cierra y devuelve el foco; tocar afuera, salir con el teclado o cambiar de página
 * también lo cierran.
 */
import { COPY_MENU_DE_ENTORNOS, ENTORNO, entornosDeLaCuenta, SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO, type NombreDeIcono } from '@be/domain';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { aplicarTema, leerTema, NOMBRE_DEL_TEMA, sePuedeGuardar, TEMA_PREDETERMINADO, TEMAS, type Tema } from '../../../lib/apariencia';
import { CERRANDO_SESION, useCerrarSesion } from '../../../lib/cerrar-sesion';
import { COPY } from '../../../lib/copy';
import { useNombrePropio } from '../../../lib/nombre-propio';
import { useRoles } from '../../../lib/roles';
import { useSesion } from '../../../lib/sesion';

export function TuCuenta() {
  const id = useId();
  const ruta = usePathname();
  const { sesion } = useSesion();
  const nombre = useNombrePropio();
  const { lectura } = useRoles();
  const { cerrar, cerrando, problema, olvidarProblema } = useCerrarSesion();
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    setAbierto(false);
    olvidarProblema();
  }, [ruta, olvidarProblema]);

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      boton.current?.focus();
    };
    const alTocar = (e: PointerEvent) => {
      if (raiz.current && e.target instanceof Node && !raiz.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('pointerdown', alTocar);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.removeEventListener('pointerdown', alTocar);
    };
  }, [abierto]);

  const entornos = lectura.tipo === 'listo' ? entornosDeLaCuenta(lectura.roles.capacidades) : [];
  return (
    <div
      ref={raiz}
      className="be-cuenta"
      onBlur={(e) => {
        if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setAbierto(false);
      }}
    >
      <button ref={boton} type="button" className="be-lado__fila be-lado__fila--cuenta" aria-expanded={abierto} aria-controls={`${id}-panel`} onClick={() => setAbierto((a) => !a)}>
        <Retrato nombre={nombre} tamano="chico" identidad={sesion?.identidadId} />
        <span className="be-lado__nombre">Tu cuenta</span>
      </button>
      {abierto ? (
        <div id={`${id}-panel`} className="be-cuenta__panel">
          {nombre ? <p className="be-cuenta__quien">{nombre}</p> : null}
          {entornos.length > 1 ? (
            <nav aria-label={COPY_MENU_DE_ENTORNOS.titulo}>
              <ul>
                {entornos.map((e) => {
                  const actual = e === 'PROFESIONAL';
                  return (
                    <li key={e}>
                      <Opcion href={actual ? '/nuevo' : ENTORNO[e].href} icono={ENTORNO[e].icono} texto={ENTORNO[e].nombre} nota={actual ? COPY_MENU_DE_ENTORNOS.actual : ENTORNO[e].ayuda} actual={actual} />
                    </li>
                  );
                })}
              </ul>
            </nav>
          ) : null}
          <ul>
            <li>
              <Opcion href="/account" icono="persona" texto="Datos de la cuenta" nota="Estado, privacidad y seguridad" />
            </li>
            <li>
              <Opcion href="/pro/guia" icono="ayuda" texto="Guía del espacio profesional" nota="Cómo se lee cada pantalla" />
            </li>
            <li>
              <Opcion href="/legal/fuentes" icono="origen" texto="Fuentes del catálogo" nota="De dónde salen los alimentos y los ejercicios" />
            </li>
            {SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO ? (
              <li>
                <Opcion href="/pro/security" icono="candado" texto="Seguridad de tu acceso" nota="Tu segundo factor y sus códigos" />
              </li>
            ) : null}
            <li>
              <Opcion href="/pro" icono="deshacer" texto="Versión anterior" nota="Sigue entera, con los mismos datos" />
            </li>
          </ul>
          <Apariencia />
          <button type="button" className="be-cuenta__opcion" onClick={() => void cerrar()} disabled={cerrando} aria-busy={cerrando}>
            <Icono nombre="salir" />
            <span>{cerrando ? CERRANDO_SESION : COPY.cerrarSesion}</span>
          </button>
          {problema ? (
            <p className="be-cuenta__problema" role="alert">
              {problema}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function Opcion({ href, icono, texto, nota, actual = false }: { href: string; icono: NombreDeIcono; texto: string; nota: string; actual?: boolean }) {
  return (
    <Enlace href={href} className="be-cuenta__opcion" aria-current={actual ? 'true' : undefined}>
      <Icono nombre={icono} />
      <span>
        {texto}
        <small>{nota}</small>
      </span>
      {actual ? <Icono nombre="tilde" tamano={18} /> : null}
    </Enlace>
  );
}

/** Azul noche o Claro: la misma preferencia de la versión anterior, guardada en este navegador (`lib/apariencia.ts`). */
export function Apariencia() {
  const id = useId();
  const [tema, setTema] = useState<Tema>(TEMA_PREDETERMINADO);
  const [guardable, setGuardable] = useState(true);
  useEffect(() => {
    const vigente = leerTema();
    setTema(vigente);
    if (document.documentElement.dataset.tema !== vigente) document.documentElement.dataset.tema = vigente;
    setGuardable(sePuedeGuardar());
  }, []);
  return (
    <fieldset className="be-cuenta__apariencia">
      <legend className="visualmente-oculto">Apariencia</legend>
      <span className="be-segmento be-segmento--entero">
        {TEMAS.map((t) => (
          <label key={t} className="be-segmento__opcion">
            <input
              type="radio"
              name={`${id}-apariencia`}
              value={t}
              checked={tema === t}
              onChange={() => {
                setTema(t);
                aplicarTema(t);
              }}
            />
            <Icono nombre={t} tamano={18} />
            {NOMBRE_DEL_TEMA[t]}
          </label>
        ))}
      </span>
      {guardable ? null : <p className="be-nota">Este navegador no guarda preferencias: vale por esta visita.</p>}
    </fieldset>
  );
}
