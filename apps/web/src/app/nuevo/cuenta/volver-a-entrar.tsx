'use client';

/** Para lo más delicado, BE pide haber entrado hace menos de diez minutos. Al volver, se sigue en Tu cuenta. */
import { Icono } from '../../../components/icono';

export function VolverAEntrar({ para, alTocar }: { para: string; alTocar: () => void }) {
  return (
    <div className="be-aparte" role="alert">
      <p>Por seguridad, para {para} tenés que haber entrado hace menos de 10 minutos. Después volvés a esta página.</p>
      <button type="button" className="be-boton" onClick={alTocar}>
        <Icono nombre="acceso" tamano={18} />
        Volver a entrar
      </button>
    </div>
  );
}
