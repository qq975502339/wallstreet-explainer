// Keep original shot numbers so gaps in presenter footage stay aligned with the film.
export function hostShots(shots) {
  return shots.filter(s => s.host).map(({i, scene, t0, t1, host, says, prompt}) => ({
    i, id: 'shot' + String(i + 1).padStart(2, '0'), scene, t0, t1, host,
    says: says ?? '', ...(prompt == null ? {} : {prompt})
  }));
}
