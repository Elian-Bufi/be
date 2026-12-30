/* Reparte el giro del brazo y del muslo sobre sí mismos a lo largo del hueso, como en una persona: cerca de la articulación gira apenas y en el codo (o la rodilla), todo.
   Sin esto, un brazo colgado con la palma para atrás gira 116° en los cuatro centímetros del hombro y la piel se estrangula.
   REPARTO(persona, huesos, THREE): después de cada `poner`, acomoda hombro_1..3 y cadera_1..3 y mueve brazo_1..2 y muslo_1..2, que son nuevos. No cambia ningún otro hueso ni la pose. */
(() => {
  const CERCA = .3, LADOS = { hombro: ['clavicle', 'upperarm', 'lowerarm', 'brazo', [.8, 0, .6]], cadera: ['pelvis', 'thigh', 'calf', 'muslo', [.3, 0, .95]] }, NUEVOS = { brazo: [.3, .65], muslo: [.3, .65] };
  const REPARTO = (per, huesos, T, orden) => {
    if (per.reparte) return per; const J = Object.fromEntries(huesos.map(([h, x, y, z]) => [h, new T.Vector3(x, y, z)])), arco = (a, b) => new T.Quaternion().setFromUnitVectors(a, b), H = per.hueso ? (n) => per.hueso(n) : (n) => per.malla.skeleton.bones[orden.indexOf(n)];
    const partes = []; for (const [n, [de, en, hasta, nuevo, des]] of Object.entries(LADOS)) for (const [l, s] of [['_l', 1], ['_r', -1]]) partes.push({ n, l, de: de === 'pelvis' ? de : de + l, en: en + l, nuevo, eje: J[hasta + l].clone().sub(J[en + l]).normalize(), des: new T.Vector3(s * des[0], des[1], des[2]) });
    const pone = (n, p, q) => { const b = H(n); if (b) { b.position.copy(p); b.quaternion.copy(q); } };
    per.giros = {};
    per.reparte = () => { for (const { n, l, de, en, nuevo, eje, des } of partes) {
      const Qp = H(de).quaternion, Qh = H(en).quaternion, donde = H(en).position, R = Qp.clone().invert().multiply(Qh), d1 = eje.clone().applyQuaternion(R), me = eje.clone().add(d1).addScaledVector(des, (1 - eje.dot(d1)) * .175).normalize(), S1 = arco(eje, me);
      const t = arco(me, d1).multiply(S1).invert().multiply(R); let an = 2 * Math.atan2(t.x * eje.x + t.y * eje.y + t.z * eje.z, t.w); if (an > Math.PI) an -= 2 * Math.PI; if (an < -Math.PI) an += 2 * Math.PI; per.giros[n + l] = an;
      const hasta = (f, g) => Qp.clone().multiply(f <= .5 ? arco(eje, eje.clone().lerp(me, f * 2).normalize()) : arco(me, me.clone().lerp(d1, f * 2 - 1).normalize()).multiply(S1)).multiply(new T.Quaternion().setFromAxisAngle(eje, an * g));
      for (const i of [1, 2, 3]) pone(`${n}_${i}${l}`, donde, hasta(i / 4, i / 4 * CERCA)); NUEVOS[nuevo].forEach((g, i) => pone(`${nuevo}_${i + 1}${l}`, donde, hasta(1, g))); } };
    const antes = per.poner; per.poner = (...a) => { const r = antes(...a); per.reparte(); return r; }; return per;
  };
  REPARTO.NUEVOS = NUEVOS; REPARTO.LADOS = LADOS; if (typeof window !== 'undefined') window.REPARTO = REPARTO; if (typeof module !== 'undefined') module.exports = REPARTO;
})();
