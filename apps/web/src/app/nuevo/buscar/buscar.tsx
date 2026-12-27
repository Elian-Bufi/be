'use client';

/**
 * Buscar desde cualquier pantalla, con Ctrl K: una persona, una receta, un ejercicio o algo para hacer.
 * - **Se maneja entero con el teclado:** el foco se queda en el campo, las flechas eligen y Enter abre. Con el mouse, cada resultado es un
 *   enlace común: Ctrl y clic lo abren en otra pestaña.
 * - **Lo que se escribe no va a la dirección** ni queda en el historial: puede ser el nombre de una persona.
 * - Si en la página hay algo sin guardar, irse pregunta como siempre (`components/salida-segura.tsx`).
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { useLosEjercicios } from '../datos/plantillas';
import type { SesionPerdida } from '../datos/usar-estante';
import { enFrase } from '../invitar/lectura';
import { useAbrir } from '../marco/abrir';
import { Falla } from '../piezas/falla';
import { FotoDelEjercicio } from '../piezas/foto';
import { Ventana } from '../piezas/ventana';
import { FotoOPlato } from '../recetas/plato';
import { alMoverse, type Hallado } from './lectura';
import { useLoHallado } from './usar-lo-hallado';
import './buscar.css';

export function Buscador({ token, identidadId, sesionPerdida, alCerrar }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; alCerrar: () => void }) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const { cambiarPor, cerrarTodas } = useAbrir();
  const { texto, alEscribir, grupos, buscando, sinLeer, aMedias, reintentar } = useLoHallado(token, identidadId, sesionPerdida);
  const [movida, setMovida] = useState<string | null>(null);

  const todos = useMemo(() => grupos.flatMap((g) => g.hallados), [grupos]);
  // Sin moverse, la primera: Enter la abre.
  const elegida = Math.max(0, todos.findIndex((h) => h.clave === movida));
  const laElegida = todos[elegida] ?? null;
  const idDe = (h: Hallado) => `${id}-${h.clave}`;

  const conFoto = useMemo(() => todos.flatMap((h) => (h.seVe.que === 'ejercicio' ? [h.seVe.exerciseId] : [])), [todos]);
  const { ficha } = useLosEjercicios(token, conFoto, sesionPerdida);

  const conElTeclado = useRef(false);
  useEffect(() => {
    if (!conElTeclado.current) return;
    conElTeclado.current = false;
    lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [movida]);

  const dibujo = ({ seVe, texto: nombre }: Hallado) => {
    switch (seVe.que) {
      case 'persona':
        return <Retrato nombre={nombre} identidad={seVe.identidad} tamano="medio" />;
      case 'ejercicio':
        return <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ficha(seVe.exerciseId)} className="be-atajo__foto" />;
      case 'receta':
        return <FotoOPlato receta={seVe.receta} token={token} sesionPerdida={sesionPerdida} className="be-atajo__foto" />;
      case 'icono':
        return (
          <span className="be-atajo__icono" aria-hidden="true">
            <Icono nombre={seVe.icono} tamano={20} />
          </span>
        );
    }
  };
  const uno = (h: Hallado) => {
    const suyo = {
      id: idDe(h),
      role: 'option',
      tabIndex: -1,
      className: 'be-atajo__uno',
      'aria-selected': h === laElegida,
      onMouseMove: () => (h === laElegida ? undefined : setMovida(h.clave)),
    } as const;
    const adentro = (
      <>
        {dibujo(h)}
        <span>
          <strong>{h.texto}</strong>
          {h.detalle ? <small>{h.detalle}</small> : null}
        </span>
      </>
    );
    const { va } = h;
    if ('abre' in va) {
      return (
        <button key={h.clave} type="button" {...suyo} onClick={() => cambiarPor(va.abre)}>
          {adentro}
        </button>
      );
    }
    return (
      <Enlace
        key={h.clave}
        href={va.href}
        prefetch={false}
        {...suyo}
        // Una página que solo cambia lo que va después del «?» no cierra las ventanas del marco: se cierran acá, cuando el enlace ya salió.
        onClick={(e) => (e.ctrlKey || e.metaKey || e.shiftKey ? undefined : window.setTimeout(cerrarTodas))}
      >
        {adentro}
      </Enlace>
    );
  };

  const hayTexto = texto.trim() !== '';
  const nada = hayTexto && !buscando && todos.length === 0;
  return (
    <Ventana titulo="Buscar" ancho="media" className="be-atajo" enfocar={campo} alCerrar={alCerrar}>
      <label htmlFor={`${id}-campo`} className="visualmente-oculto">
        Persona, receta, ejercicio o acción
      </label>
      <div className="be-buscar">
        <Icono nombre="buscar" tamano={18} />
        <input
          ref={campo}
          id={`${id}-campo`}
          type="text"
          inputMode="search"
          enterKeyHint="go"
          autoComplete="off"
          spellCheck={false}
          placeholder="Persona, receta, ejercicio o acción"
          value={texto}
          role="combobox"
          aria-expanded={todos.length > 0}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={laElegida ? idDe(laElegida) : undefined}
          onChange={(e) => {
            alEscribir(e.target.value);
            setMovida(null);
            lista.current?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!e.repeat && laElegida) document.getElementById(idDe(laElegida))?.click();
              return;
            }
            const a = alMoverse(e.key, todos.length, elegida);
            if (a === null) return;
            e.preventDefault();
            conElTeclado.current = true;
            setMovida(todos[a]?.clave ?? null);
          }}
        />
        {texto ? (
          <button
            type="button"
            aria-label="Borrar la búsqueda"
            onClick={() => {
              alEscribir('');
              setMovida(null);
              campo.current?.focus();
            }}
          >
            <Icono nombre="cerrar" tamano={18} />
          </button>
        ) : null}
      </div>
      <div ref={lista} className="be-atajo__resultados">
        <div id={`${id}-lista`} role="listbox" aria-label="Resultados">
          {grupos.map((g) => (
            <div key={g.clave} role="group" aria-labelledby={`${id}-${g.clave}`} className="be-atajo__grupo">
              <p id={`${id}-${g.clave}`}>
                {g.titulo}
                {g.deCuantos ? <small>{`${g.hallados.length} de ${g.deCuantos}`}</small> : null}
              </p>
              {g.hallados.map(uno)}
            </div>
          ))}
        </div>
        {nada ? <p className="be-vacio">Nada con ese nombre.</p> : null}
        {hayTexto && buscando ? <p className="be-nota be-atajo__buscando">Buscando…</p> : null}
        {sinLeer.length > 0 ? <Falla texto={`No se pudieron leer ${enFrase(sinLeer)}: puede faltar algo en la búsqueda.`} reintentar={reintentar} /> : null}
        {hayTexto && aMedias && sinLeer.length === 0 ? <p className="be-nota be-atajo__buscando">No se terminó de leer todo: puede haber más.</p> : null}
      </div>
      <p className="visualmente-oculto" role="status">
        {!hayTexto || buscando ? '' : todos.length === 0 ? 'Nada con ese nombre.' : `${todos.length} ${todos.length === 1 ? 'resultado' : 'resultados'}.`}
      </p>
      <p className="be-atajo__teclas" aria-hidden="true">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> elegir
        </span>
        <span>
          <kbd>Enter</kbd> abrir
        </span>
        <span>
          <kbd>Esc</kbd> cerrar
        </span>
      </p>
    </Ventana>
  );
}
