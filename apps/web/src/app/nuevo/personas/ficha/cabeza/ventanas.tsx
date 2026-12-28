'use client';

/** Lo que se abre encima de la ficha desde cualquier pestaña (`que-abrir.ts`): una ventana por vez. */
import { RecorridoGuiado } from '../../../../../components/recorrido-guiado';
import { VentanaDeCargar } from '../cargar/ventana';
import { VentanaDeHistoria } from '../historia/ventana';
import { VentanaDeNota } from '../nota/ventana';
import { VentanaDePedirHabitos } from '../pedir/sus-habitos';
import { VentanaDePedir } from '../pedir/ventana';
import { useFicha } from '../usar-ficha';
import { VentanaDeAcceso } from './acceso';
import { nombreDePila } from './mensajes';
import type { QueAbrir } from './que-abrir';
import { RECORRIDO_DE_LA_FICHA_NUEVA } from './recorrido';
import { VentanaDelVinculo } from './vinculo';
import { VentanaDeWhatsApp } from './whatsapp';

export type VentanaDeLaFicha = Exclude<QueAbrir, { que: 'contexto' }>;

/** Desde «Qué comparte con vos»: al cancelar se vuelve ahí. */
function ElVinculo({ de: { area, vinculoId }, alCerrar }: { de: Extract<QueAbrir, { que: 'vinculo' }>; alCerrar: () => void }) {
  const { vinculos, nombre, token, sesionPerdida, releer, avisar, abrir, loCambieYo } = useFicha();
  const vinculo = vinculos.find((v) => v.relationshipId === vinculoId);
  if (!vinculo) return null;
  return (
    <VentanaDelVinculo
      vinculo={vinculo}
      area={area}
      quien={nombreDePila(nombre) ?? nombre}
      token={token}
      sesionPerdida={sesionPerdida}
      releer={releer}
      alQuedar={(texto) => {
        loCambieYo(area);
        avisar({ texto });
        alCerrar();
      }}
      alCerrar={() => abrir({ que: 'acceso' })}
    />
  );
}

export function Ventanas({ abierta, alCerrar }: { abierta: VentanaDeLaFicha | null; alCerrar: () => void }) {
  switch (abierta?.que) {
    case 'whatsapp':
      return <VentanaDeWhatsApp con={abierta.con ?? null} alCerrar={alCerrar} />;
    case 'acceso':
      return <VentanaDeAcceso alCerrar={alCerrar} />;
    case 'vinculo':
      return <ElVinculo key={abierta.vinculoId} de={abierta} alCerrar={alCerrar} />;
    case 'habitos':
      return <VentanaDePedirHabitos area={abierta.area ?? null} alCerrar={alCerrar} />;
    case 'nota':
      return <VentanaDeNota area={abierta.area ?? null} para={abierta.para ?? null} corrige={abierta.corrige ?? null} alCerrar={alCerrar} />;
    case 'pedir':
      return <VentanaDePedir area={abierta.area ?? null} alCerrar={alCerrar} />;
    case 'cargar':
      return <VentanaDeCargar key={abierta.solicitudId} solicitudId={abierta.solicitudId} alCerrar={alCerrar} />;
    case 'historia':
      return <VentanaDeHistoria area={abierta.area ?? null} alCerrar={alCerrar} />;
    case 'recorrido':
      return <RecorridoGuiado definicion={RECORRIDO_DE_LA_FICHA_NUEVA} abierto alCerrar={alCerrar} />;
    default:
      return null;
  }
}
