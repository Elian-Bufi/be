'use client';

/**
 * El contexto de la persona, al lado de lo que se mira: lo que respondió, tus notas, las del equipo, lo que le pediste y su cuerpo.
 * - **No es una ventana:** con él abierto se sigue usando la ficha y se cambia de pestaña. En una pantalla ancha empuja lo de al lado;
 *   en una más angosta va encima de su borde derecho. En el teléfono sí es una ventana, porque ocupa todo.
 * - Al abrirlo, el foco va a su título; al cerrarlo (con su botón, con Escape o con Alt + C) vuelve adonde estaba.
 * - Recién al mirar una parte se lee lo de esa parte.
 */
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { useBorradorDeNota } from '../../../datos/notas';
import { Segmento } from '../../../piezas/segmento';
import { Ventana } from '../../../piezas/ventana';
import { VISTAS_DEL_CONTEXTO, type VistaDelContexto } from '../cabeza/que-abrir';
import { pestanaDe } from '../rutas';
import { useFicha } from '../usar-ficha';
import './contexto.css';
import { Cuerpo } from './cuerpo';
import { Equipo } from './equipo';
import { Pedidos } from './pedidos';
import { Respuestas } from './respuestas-de-la-persona';
import { TusNotas } from './tus-notas';
import type { ElContexto } from './usar-contexto';

const TEXTO: Readonly<Record<VistaDelContexto, string>> = { respuestas: 'Respuestas', notas: 'Tus notas', equipo: 'Equipo', pedidos: 'Pedidos', cuerpo: 'Cuerpo' };
const TELEFONO = '(max-width: 47.5em)';

function useEnElTelefono(): boolean {
  const [si, setSi] = useState(() => window.matchMedia(TELEFONO).matches);
  useEffect(() => {
    const ventana = window.matchMedia(TELEFONO);
    const mirar = () => setSi(ventana.matches);
    ventana.addEventListener('change', mirar);
    return () => ventana.removeEventListener('change', mirar);
  }, []);
  return si;
}

/** `conVentana`: hay otra ventana de la ficha encima. */
export function PanelDelContexto({ contexto, conVentana }: { contexto: ElContexto; conVentana: boolean }) {
  const { ver, abrir, cerrar, pedido } = contexto;
  if (!ver) return null;
  return <Abierto ver={ver} pedido={pedido} conVentana={conVentana} elegir={abrir} cerrar={cerrar} />;
}

function Abierto({ ver, pedido, conVentana, elegir, cerrar }: { ver: VistaDelContexto; pedido: number; conVentana: boolean; elegir: ElContexto['abrir']; cerrar: () => void }) {
  const cabeComoTelefono = useEnElTelefono();
  const [enElTelefono, setEnElTelefono] = useState(cabeComoTelefono);
  // Al girar una tableta el costado pasa a ser una ventana, y taparía la que está abierta: espera a que se cierre.
  if (!conVentana && enElTelefono !== cabeComoTelefono) setEnElTelefono(cabeComoTelefono);
  const titulo = useRef<HTMLHeadingElement>(null);
  const antes = useRef<Element | null>(null);
  const costado = useRef<HTMLElement>(null);

  // Si quedó abierto de antes de recargar, el foco no se mueve: nadie lo acaba de pedir.
  useLayoutEffect(() => {
    if (pedido === 0 || costado.current?.contains(document.activeElement)) return;
    antes.current = document.activeElement;
    titulo.current?.focus();
  }, [pedido]);
  useLayoutEffect(
    () => () => {
      const volver = antes.current;
      // Solo si el foco se iba a perder: quien cerró con Alt + C desde otro lado sigue ahí.
      if (document.activeElement === null || document.activeElement === document.body) (volver instanceof HTMLElement && volver.isConnected ? volver : document.querySelector<HTMLElement>('[data-recorrido="ficha-contexto"]'))?.focus();
    },
    [],
  );

  const partes = <Segmento etiqueta="Qué ver del contexto" valor={ver} opciones={VISTAS_DEL_CONTEXTO.map((v) => ({ valor: v, texto: TEXTO[v] }))} alElegir={elegir} />;
  if (enElTelefono) {
    return (
      <Ventana titulo="Contexto" ancho="cajon" queMuestra={ver} alCerrar={cerrar}>
        <div className="be-contexto__partes">{partes}</div>
        <UnaParte ver={ver} elegir={elegir} />
      </Ventana>
    );
  }
  return (
    <aside
      ref={costado}
      className="be-contexto"
      aria-labelledby="titulo-del-contexto"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        cerrar();
      }}
    >
      <header>
        <h2 ref={titulo} id="titulo-del-contexto" tabIndex={-1}>
          Contexto
        </h2>
        <button type="button" className="be-redondo" onClick={cerrar} aria-label="Cerrar el contexto" aria-keyshortcuts="Alt+C">
          <Icono nombre="cerrar" />
        </button>
        <div className="be-contexto__partes">{partes}</div>
      </header>
      <div className="be-contexto__adentro" key={ver}>
        <UnaParte ver={ver} elegir={elegir} />
      </div>
    </aside>
  );
}

function UnaParte({ ver, elegir }: { ver: VistaDelContexto; elegir: ElContexto['abrir'] }) {
  const { id, vuelta } = useFicha();
  const mirando = pestanaDe(usePathname()).area;
  const { texto, escribir } = useBorradorDeNota(id);
  switch (ver) {
    case 'respuestas':
      return <Respuestas key={vuelta} mirando={mirando} />;
    case 'notas':
      return <TusNotas borrador={texto} escribir={escribir} />;
    case 'equipo':
      return <Equipo key={vuelta} mirando={mirando} />;
    case 'pedidos':
      return <Pedidos key={vuelta} />;
    case 'cuerpo':
      return <Cuerpo key={vuelta} />;
  }
}
