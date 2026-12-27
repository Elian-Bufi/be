'use client';

/** Copiar algo y decir si se pudo, en el mismo botón: el lugar no cambia y el lector de pantalla lo oye. */
import { useState } from 'react';
import { Icono } from '../../../components/icono';

export function Copiar({ texto, dice, compacto = false, alCopiar }: { texto: string; dice: string; compacto?: boolean; alCopiar?: () => void }) {
  const [como, setComo] = useState<'no' | 'si' | 'fallo'>('no');
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setComo('si');
      alCopiar?.();
    } catch {
      setComo('fallo');
    }
  };
  return (
    <span className="be-cuenta2__copiar">
      <button type="button" className={`be-boton ${compacto ? 'be-boton--secundario be-boton--compacto' : ''}`} onClick={() => void copiar()}>
        <Icono nombre={como === 'si' ? 'tilde' : 'duplicar'} tamano={18} />
        {dice}
      </button>
      <span className="be-nota" role="status">
        {como === 'si' ? 'Quedó copiado.' : como === 'fallo' ? 'No se pudo copiar: marcalo y copialo a mano.' : ''}
      </span>
    </span>
  );
}
