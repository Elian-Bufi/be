'use client';

/**
 * Escribirle por WhatsApp: se elige con qué mensaje empezar, se cambia lo que haga falta y se abre WhatsApp en otra pestaña con eso
 * escrito. Nada se manda desde BE.
 * - **Con su celular** se abre su conversación y el número se puede copiar. Sin él, WhatsApp deja elegir el contacto.
 * - Al abrir la ventana se vuelve a leer su ficha: el número lo cambia ella, desde la app.
 */
import { fechaCivil, telefonoLegible } from '@be/domain';
import { useEffect, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { useNombresOcultos } from '../../../../../lib/nombres-ocultos';
import { enlaceDeRecordatorio } from '../../../../../lib/recordatorio-por-whatsapp';
import { telefonoALaVista } from '../../../../../lib/telefono-a-la-vista';
import { Campo } from '../../../piezas/campo';
import { Pastillas } from '../../../piezas/pastillas';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { useFicha } from '../usar-ficha';
import { mensajesParaEscribirle, nombreDePila } from './mensajes';

/** Más largo, WhatsApp lo corta al abrirlo. */
const TOPE = 1000;

export function VentanaDeWhatsApp({ con = null, alCerrar }: { /** Con qué mensaje empieza, si se puede ofrecer. */ con?: string | null; alCerrar: () => void }) {
  const { nombre, persona, tablero, hoy, zona, releer } = useFicha();
  useEffect(() => releer(), [releer]);
  const { nutrition, training } = tablero.domains;
  const diaDe = (instante: string | null | undefined) => (instante ? fechaCivil(instante, zona) : null);
  const [mensajes] = useState(() =>
    mensajesParaEscribirle({
      nombre,
      pendientes: persona.pendientes ?? [],
      ultimos: {
        ...(nutrition.available ? { nutricion: diaDe(nutrition.summary?.lastIntakeAt) } : {}),
        ...(training.available ? { entrenamiento: diaDe(training.summary?.lastExecutionAt) } : {}),
      },
      planes: {
        ...(nutrition.available ? { nutricion: diaDe(nutrition.summary?.activePlan?.activatedAt) } : {}),
        ...(training.available ? { entrenamiento: diaDe(training.summary?.activePlan?.activatedAt) } : {}),
      },
      hoy,
      sitio: window.location.origin,
    }),
  );
  const [texto, setTexto] = useState(() => (mensajes.find((m) => m.clave === (con ?? 'saludo')) ?? mensajes[0])?.mensaje ?? '');
  const telefono = telefonoALaVista(tablero.adviseeProfile?.phone, useNombresOcultos());
  const elegido = mensajes.find((m) => m.mensaje === texto)?.clave;
  return (
    <Ventana
      titulo={`Escribirle a ${nombreDePila(nombre) ?? nombre}`}
      bajada="Se abre WhatsApp en otra pestaña, con el mensaje escrito."
      ancho="chica"
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <a className="be-boton" href={enlaceDeRecordatorio(telefono, texto.trim())} target="_blank" rel="noopener noreferrer" onClick={() => window.setTimeout(alCerrar)}>
            Abrir WhatsApp
            <Icono nombre="abrir" tamano={15} />
          </a>
        </>
      }
    >
      <div className="be-ficha__escribir">
        {mensajes.length > 1 ? (
          <Pastillas etiqueta="Con qué mensaje empezar" opciones={mensajes.map((m) => ({ valor: m.clave, texto: m.texto }))} elegidas={elegido ? [elegido] : []} alTocar={(clave) => setTexto(mensajes.find((m) => m.clave === clave)?.mensaje ?? '')} />
        ) : null}
        <Campo etiqueta="El mensaje" valor={texto} alCambiar={setTexto} maximo={TOPE} renglones={4} />
        {telefono ? <SuNumero telefono={telefono} /> : <p className="be-nota">No cargó su celular en BE: en WhatsApp elegís el contacto.</p>}
      </div>
    </Ventana>
  );
}

function SuNumero({ telefono }: { telefono: string }) {
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`+${telefono.replace(/\D/g, '')}`);
      setCopiado('si');
    } catch {
      setCopiado('no');
    }
  };
  return (
    <p className="be-ficha__numero">
      <span>{telefonoLegible(telefono)}</span>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => void copiar()}>
        <Icono nombre={copiado === 'si' ? 'tilde' : 'duplicar'} tamano={15} />
        {copiado === 'si' ? 'Copiado' : 'Copiar el número'}
      </button>
      <span className="be-nota" role="status">
        {copiado === 'no' ? 'El navegador no dejó copiarlo.' : ''}
      </span>
    </p>
  );
}
