'use client';

/** Copiar algo que se ve una sola vez. Dice si se copió: si el navegador no lo deja, hay que copiarlo a mano y se dice eso. */
import { useEffect, useState } from 'react';
import { Icono } from '../../../components/icono';

const UN_RATO = 4000;

export function Copiar({ que, texto }: { que: string; texto: string }) {
  const [como, setComo] = useState<'copiado' | 'no-se-pudo' | null>(null);
  useEffect(() => {
    if (como !== 'copiado') return;
    const espera = setTimeout(() => setComo(null), UN_RATO);
    return () => clearTimeout(espera);
  }, [como]);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(que);
      setComo('copiado');
    } catch {
      setComo('no-se-pudo');
    }
  };
  return (
    <>
      <button type="button" className="be-boton be-boton--secundario" onClick={() => void copiar()}>
        <Icono nombre={como === 'copiado' ? 'tilde' : 'duplicar'} tamano={18} />
        {como === 'copiado' ? 'Copiado' : texto}
      </button>
      <span className={como === 'no-se-pudo' ? 'be-nota' : 'visualmente-oculto'} role="status">
        {como === 'copiado' ? 'Copiado.' : como === 'no-se-pudo' ? 'Este navegador no dejó copiarlo: hacelo a mano.' : ''}
      </span>
    </>
  );
}
