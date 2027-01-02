/**
 * Si este navegador puede dibujar en 3D: el salón usa WebGL 2. Se prueba de verdad y se suelta enseguida, porque uno con la placa de video
 * apagada tiene todo lo demás. Se pregunta antes de ofrecerlo.
 */
export function puedeEn3D(crear: () => HTMLCanvasElement = () => document.createElement('canvas')): boolean {
  try {
    const gl = crear().getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}
