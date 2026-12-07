'use client';

/**
 * DL-208 (pedido de Dirección del 2026-12-02): lo que la persona cargó en la app para sus profesionales, en la ficha.
 * - **El perfil de la persona** (`adviseeProfile` de API-DSH-03: el sexo para los cálculos y el teléfono celular) va en un
 *   contexto: lo ponen la ficha (`workspace.tsx`) y el marco de cada área (`marco-del-area.tsx`), que ya leen API-DSH-03, y
 *   lo lee quien lo necesita sin pedirlo otra vez (la figura de «Última toma» empieza en su sexo). Antes de armar un
 *   enlace de WhatsApp, se vuelve a leer (crítica del 2026-12-04; `relectura-del-perfil.ts`, que la ficha y el marco dan
 *   en `ProveedorDeLaRelecturaDelPerfil`): si la persona cargó su celular en la app con la web abierta, sale el de ahora.
 * - **El teléfono en el encabezado de la ficha:** legible («+54 9 11 5555-0000»), con «Escribir por WhatsApp», que abre
 *   `https://wa.me/<dígitos>` en otra pestaña, y «Copiar el número». Sin teléfono, solo «Escribir por WhatsApp» con el
 *   saludo escrito, para elegir el contacto (crítica del 2026-12-04); nunca un «sin dato» ruidoso. Lo ve
 *   el profesional con un vínculo activo; la API ya lo decide. Con «Ocultar nombres» (TB-05) no se ve nada del teléfono.
 * El teléfono es un dato personal (C3): no se guarda en el navegador ni se manda a ningún otro lado.
 */
import { COPY_DATOS_DEL_PERFIL, enlaceDeWhatsApp, telefonoLegible, type PerfilDelAsesorado } from '@be/domain';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Icono } from '../../../components/icono';
import { useNombresOcultos } from '../../../lib/nombres-ocultos';
import { enlaceParaElegirElContacto } from '../../../lib/recordatorio-por-whatsapp';
import { telefonoALaVista } from '../../../lib/telefono-a-la-vista';

const C = COPY_DATOS_DEL_PERFIL.ficha;

const ContextoDelPerfilDeLaPersona = createContext<PerfilDelAsesorado | null>(null);

/** Lo pone quien leyó API-DSH-03: la ficha y el marco de cada área. `null` mientras no se leyó, o sin acceso. */
export const ProveedorDelPerfilDeLaPersona = ContextoDelPerfilDeLaPersona.Provider;

/** El sexo para los cálculos y el teléfono que la persona cargó, o `null` si todavía no se leyó la ficha. */
export function usePerfilDeLaPersona(): PerfilDelAsesorado | null {
  return useContext(ContextoDelPerfilDeLaPersona);
}

/**
 * Crítica del 2026-12-04 («Avisale por WhatsApp» con el teléfono viejo): quien arma un enlace de WhatsApp pide volver a
 * leer el perfil antes (`relectura-del-perfil.ts`, que decide si de verdad sale el pedido). Lo ponen la ficha y el marco
 * de cada área, junto con el perfil; fuera de ellos no hace nada.
 */
const ContextoDeLaRelectura = createContext<() => void>(() => undefined);
export const ProveedorDeLaRelecturaDelPerfil = ContextoDeLaRelectura.Provider;
export function useReleerElPerfil(): () => void {
  return useContext(ContextoDeLaRelectura);
}

/** Cuánto queda a la vista «Número copiado». */
const COPIADO_MS = 2_500;

/**
 * El teléfono de la persona en el encabezado de la ficha, con sus dos accesos. Sin teléfono no dibuja nada; con «Ocultar
 * nombres» tampoco: el número identifica a la persona como su nombre (`lib/telefono-a-la-vista.ts`).
 */
export function TelefonoDeLaPersona({ telefono: guardado, nombre = null, leido = true }: { telefono: string | null; nombre?: string | null; leido?: boolean }) {
  const nombresOcultos = useNombresOcultos();
  const telefono = telefonoALaVista(guardado, nombresOcultos);
  // Al acercarse a «Escribir por WhatsApp» o a «Copiar el número», el perfil se vuelve a leer: si la persona cargó (o
  // cambió) su celular desde la app, el enlace sale con el de ahora.
  const releer = useReleerElPerfil();
  const [copia, setCopia] = useState<'copiado' | 'fallo' | null>(null);
  const reloj = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (reloj.current !== null) window.clearTimeout(reloj.current);
    },
    [],
  );
  // Crítica de Dirección del 2026-12-04: «Escribir por WhatsApp» siempre a mano en la ficha, para avisarle algo rápido.
  // Sin el celular de la persona, abre WhatsApp con el saludo ya escrito y el profesional elige el contacto: BE nunca le
  // escribe a un número que la persona no cargó.
  // Con «Ocultar nombres» no se ve nada del teléfono, ni «Escribir por WhatsApp» (`telefono-a-la-vista.ts`).
  if (nombresOcultos) return null;
  if (!telefono) {
    if (!leido || guardado) return null;
    return (
      <p className="marco-de-la-ficha__telefono" data-telefono-de-la-persona="sin-telefono">
        <a className="boton boton--discreto boton--compacto" href={enlaceParaElegirElContacto(nombre)} target="_blank" rel="noopener noreferrer" data-escribir-por-whatsapp="elegir-contacto" onPointerEnter={releer} onFocus={releer}>
          <Icono nombre="texto" tamano={15} />
          {C.escribirPorWhatsApp}
          <span className="visualmente-oculto"> (se abre en otra pestaña; la persona no cargó su celular: elegís el contacto)</span>
        </a>
      </p>
    );
  }
  const legible = telefonoLegible(telefono);

  async function copiar() {
    let resultado: 'copiado' | 'fallo' = 'fallo';
    try {
      // El número para marcar, con el «+» y sin espacios: se pega igual en el teléfono, en WhatsApp o en una agenda.
      await navigator.clipboard.writeText(`+${telefono}`);
      resultado = 'copiado';
    } catch {
      resultado = 'fallo';
    }
    setCopia(resultado);
    if (reloj.current !== null) window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => setCopia(null), COPIADO_MS);
  }

  return (
    <p className="marco-de-la-ficha__telefono" data-telefono-de-la-persona>
      <span className="marco-de-la-ficha__numero">
        <span className="visualmente-oculto">{C.telefono}: </span>
        <span className="cifra">{legible}</span>
      </span>
      <a className="boton boton--discreto boton--compacto" href={enlaceDeWhatsApp(telefono)} target="_blank" rel="noopener noreferrer" data-escribir-por-whatsapp onPointerEnter={releer} onFocus={releer}>
        <Icono nombre="texto" tamano={15} />
        {C.escribirPorWhatsApp}
        <span className="visualmente-oculto"> (se abre en otra pestaña)</span>
      </a>
      <button type="button" className="boton boton--discreto boton--compacto" onClick={() => void copiar()} data-copiar-el-numero onPointerEnter={releer} onFocus={releer}>
        <Icono nombre="duplicar" tamano={15} />
        {C.copiarNumero}
      </button>
      <span className="marco-de-la-ficha__copiado nota" role="status">
        {copia === 'copiado' ? C.copiado : copia === 'fallo' ? C.noSeCopio : ''}
      </span>
    </p>
  );
}
