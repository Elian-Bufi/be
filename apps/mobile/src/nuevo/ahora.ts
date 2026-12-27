/**
 * La hora de ahora para una pantalla: la del reloj del servidor, en horas con decimales (13:15 es 13,25), que es como la
 * usan el aro y «¿Cuándo fue?». Se vuelve a leer cada medio minuto.
 */
import { useEffect, useState } from 'react';
import { hora as horaEscrita } from '../formato';
import { relojDelServidor } from '../reloj-del-servidor';
import { horaDecimal } from './inicio/dia';

/** La hora de un instante, en horas con decimales. */
export const horaDe = (iso: string): number => horaDecimal(horaEscrita(iso));

export const leerAhora = (): number => horaDe(new Date(relojDelServidor.ahora()).toISOString());

export function useAhora(): number {
  const [ahora, setAhora] = useState(leerAhora);
  useEffect(() => {
    const reloj = setInterval(() => setAhora(leerAhora()), 30_000);
    return () => clearInterval(reloj);
  }, []);
  return ahora;
}
