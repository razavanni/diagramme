import { parse, flatten } from '../plan';
import { depArrows } from './gantt';

describe('depArrows', () => {
  const items = (text: string, pos: [number, number][]) =>
    flatten(parse(text)).map((r, k) => ({
      r,
      m: 15 + k * 30,
      x1: pos[k][0],
      x2: pos[k][1],
      kind: 'bar',
      crit: false,
    }));

  it('führt EA vom Ende des Vorgängers zum Anfang des Nachfolgers', () => {
    const [a] = depArrows(items('A | 2d\nB | 1d | nach 1', [[0, 100], [200, 250]]), 30);
    expect(a.d).toBe('M98 15H104V45H202');
    expect(a.head).toBe('197,41 202,45 197,49'); // Spitze zeigt nach rechts
  });

  it('macht bei direkt anschließenden Balken einen Bogen zwischen den Zeilen', () => {
    const [a] = depArrows(items('A | 2d\nB | 1d | nach 1', [[0, 100], [100, 150]]), 30);
    expect(a.d).toBe('M98 15H104V30H94V45H102');
  });

  it('kommt bei EE von rechts am Ende des Nachfolgers an', () => {
    const [a] = depArrows(items('A | 2d\nB | 1d | nach 1 EE', [[0, 100], [50, 100]]), 30);
    expect(a.d).toBe('M98 15H106V45H98');
    expect(a.head).toBe('103,41 98,45 103,49');
  });
});
