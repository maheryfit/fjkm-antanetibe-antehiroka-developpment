import { describe, expect, it } from 'vitest';
import { csvLine } from '../../src/lib/csv.js';
import { describeError, fingerprintOf } from '../../src/modules/logs/recorder.js';

const of = (message: string, path = '/persons/12') => fingerprintOf({ source: 'api', code: 500, path, message });

describe('empreinte d’erreur', () => {
  it('ignore les identifiants, les nombres et les valeurs citées', () => {
    expect(of("Duplicate entry 'a@b.mg' for key 12")).toBe(of("Duplicate entry 'c@d.mg' for key 345", '/persons/999'));
    expect(of('Table missing')).not.toBe(of('Column missing'));
    expect(of('Table missing')).toMatch(/^[0-9a-f]{40}$/);
  });
  it('ne garde ni valeur citée, ni adresse e-mail, ni paramètres de requête', () => {
    const error = new Error('Failed query: select * from users where email = ?\nparams: rasoa@fjkm.test,secret', { cause: new Error("Duplicate entry 'rasoa@fjkm.test' for key 'uq'") });
    const { message, stack } = describeError(error);
    expect(message).toBe('Duplicate entry ? for key ?');
    expect(`${message}${stack}`).not.toContain('rasoa');
    expect(stack).toMatch(/^\s+at /);
  });
});

describe('CSV', () => {
  it('échappe les guillemets et désarme les formules', () => {
    expect(csvLine(['a"b', '=1+1', '-2', '@x', null, 5])).toBe('"a""b","\'=1+1","\'-2","\'@x","","5"\r\n');
  });
});
