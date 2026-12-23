import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actorWith, errorOn, freshApi, type ContentActor } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let api: Awaited<ReturnType<typeof freshApi>>;
let admin: ContentActor;
let translator: ContentActor;
let group: string;

beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  // Le plafond de longueur est désactivé par défaut : cette suite exerce le cas avec limite.
  api = await freshApi(t, { TRANSLATION_LENGTH_TOLERANCE: '1.25' });
  admin = await actorWith(t, api, 'admin');
  translator = await actorWith(t, api, 'translator');
  group = await rows(t).group();
});

const SOURCE = { roleLabel: 'Mpitandrina eto Antanetibe', note: 'Tantara fohy momba azy.' };
const FR = { roleLabel: 'Pasteur à Antanetibe', note: 'Courte histoire.' };
const personBody = (extra: object = {}) => ({ name: 'RAKOTO I', yearsLabel: '1886 – 1964', groupId: group, ...SOURCE, ...extra });
/** Une personne publiée, comme la file de travail l'attend. */
async function publishedPerson(extra: object = {}) {
  const made = (await admin.call('post', '/persons', personBody(extra)).expect(201)).body.data;
  await admin.call('post', `/persons/${made.id}/publish`).expect(200);
  return made.id as string;
}
const path = (id: string, locale?: string, action?: string) => `/translations/person/${id}${locale ? `/${locale}` : ''}${action ? `/${action}` : ''}`;
const detail = async (id: string) => (await admin.call('get', path(id)).expect(200)).body.data;
const fr = async (id: string) => (await detail(id)).translations.find((entry: { locale: string }) => entry.locale === 'fr');
const save = (id: string, fields: object, locale = 'fr', ifMatch?: number, actor: ContentActor = translator) => actor.call('put', path(id, locale), { fields }, ifMatch);

describe('traduction d’une fiche', () => {
  it('montre la source et « manque » pour chaque langue activée', async () => {
    const id = await publishedPerson();
    const found = await detail(id);
    expect(found).toMatchObject({ entityType: 'person', entityId: id, source: SOURCE });
    expect(found.translations.map((entry: { locale: string; reviewStatus: string }) => [entry.locale, entry.reviewStatus])).toEqual([
      ['fr', 'missing'],
      ['en', 'missing'],
    ]);
  });

  it('crée un brouillon humain, puis exige If-Match pour le remplacer', async () => {
    const id = await publishedPerson();
    const created = await save(id, FR);
    expect(created.status).toBe(200);
    expect(created.headers.etag).toBe('"1"');
    expect(created.body.data).toMatchObject({ locale: 'fr', reviewStatus: 'draft', origin: 'human', isOutdated: false, fields: FR, version: 1 });

    expect((await save(id, FR)).status).toBe(428);
    expect((await save(id, FR, 'fr', 5)).status).toBe(412);
    const replaced = await save(id, { ...FR, note: 'Une autre histoire.' }, 'fr', 1);
    expect(replaced.body.data).toMatchObject({ version: 2, fields: { note: 'Une autre histoire.' } });
  });

  it('sans limite de longueur (tolérance 0, le défaut), un texte plus long que la source est accepté', async () => {
    api = await freshApi(t, { TRANSLATION_LENGTH_TOLERANCE: '0' });
    admin = await actorWith(t, api, 'admin');
    translator = await actorWith(t, api, 'translator');
    group = await rows(t).group();
    const id = await publishedPerson();
    const long = await save(id, { roleLabel: 'x'.repeat(SOURCE.roleLabel.length * 5) });
    expect(long.status).toBe(200);
    expect((await admin.call('get', '/translations/provider')).body.data).toMatchObject({ lengthTolerance: 0 });
  });

  it('refuse un champ hors registre, un texte trop long, la langue source et une langue inconnue', async () => {
    const id = await publishedPerson();
    const unknown = await save(id, { name: 'Autre nom' });
    expect(unknown.status).toBe(422);
    expect(unknown.body.code).toBe('TRANSLATION_FIELD_UNKNOWN');
    expect(errorOn(unknown, 'name')).toBeDefined();

    const long = await save(id, { roleLabel: 'x'.repeat(SOURCE.roleLabel.length * 2) });
    expect(long.status).toBe(422);
    expect(errorOn(long, 'roleLabel')).toMatchObject({ code: 'too_long' });
    // Dans la tolérance (25 %), le texte passe.
    expect((await save(id, { roleLabel: 'x'.repeat(Math.floor(SOURCE.roleLabel.length * 1.2)) })).status).toBe(200);

    expect((await save(id, FR, 'mg')).body.code).toBe('LOCALE_IS_SOURCE');
    expect((await save(id, FR, 'xx')).body.code).toBe('LOCALE_NOT_ENABLED');
  });

  it('une fiche supprimée ou inconnue n’a pas de traduction', async () => {
    const id = await publishedPerson();
    await admin.call('delete', `/persons/${id}`, undefined, 2).expect(204);
    expect((await admin.call('get', path(id))).status).toBe(404);
    expect((await admin.call('get', path('99999'))).status).toBe(404);
  });

  it('chaque action est tracée dans le journal d’audit, sans copier les textes', async () => {
    const id = await publishedPerson();
    await save(id, FR);
    await admin.call('post', path(id, 'fr', 'approve')).expect(200);
    const log = await t.query("SELECT action, changes FROM audit_log WHERE entity = 'translations' ORDER BY id");
    expect(log.map((row) => row.action)).toEqual(['translate', 'approve']);
    expect(JSON.stringify(log)).not.toContain('Courte histoire');
  });
});

describe('droits : traduire et approuver sont séparés', () => {
  it('un traducteur saisit et supprime, mais n’approuve pas', async () => {
    const id = await publishedPerson();
    await save(id, FR);
    const refused = await translator.call('post', path(id, 'fr', 'approve'));
    expect(refused.status).toBe(403);
    expect(refused.body.details).toMatchObject({ required: expect.stringContaining('publish') });
    expect((await translator.call('delete', path(id, 'fr'))).status).toBe(204);
  });

  it('un lecteur lit mais ne traduit pas', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    const id = await publishedPerson();
    expect((await viewer.call('get', path(id))).status).toBe(200);
    expect((await save(id, FR, 'fr', undefined, viewer)).status).toBe(403);
  });
});

describe('approbation', () => {
  it('refuse une traduction incomplète, puis approuve et prévient la landing pour cette langue', async () => {
    const id = await publishedPerson();
    await save(id, { roleLabel: FR.roleLabel });
    const incomplete = await admin.call('post', path(id, 'fr', 'approve'));
    expect(incomplete.status).toBe(422);
    expect(incomplete.body.code).toBe('TRANSLATION_INCOMPLETE');
    expect(errorOn(incomplete, 'note')).toBeDefined();

    await save(id, FR, 'fr', 1);
    api.revalidations.calls.length = 0;
    const approved = await admin.call('post', path(id, 'fr', 'approve'));
    expect(approved.body.data).toMatchObject({ reviewStatus: 'approved', approvedBy: admin.id });
    expect(approved.body.data.approvedAt).toEqual(expect.any(String));
    expect(api.revalidations.calls.flat()).toContain('persons:fr');
  });

  it('retirer l’approbation, ou modifier une traduction approuvée, la remet en brouillon', async () => {
    const id = await publishedPerson();
    await save(id, FR);
    await admin.call('post', path(id, 'fr', 'approve')).expect(200);
    const back = await admin.call('post', path(id, 'fr', 'unapprove'));
    expect(back.body.data).toMatchObject({ reviewStatus: 'draft', approvedBy: null, approvedAt: null });

    await admin.call('post', path(id, 'fr', 'approve')).expect(200);
    const edited = await save(id, { ...FR, note: 'Corrigée.' }, 'fr', (await fr(id)).version);
    expect(edited.body.data).toMatchObject({ reviewStatus: 'draft', approvedAt: null });
  });
});

describe('péremption de la source', () => {
  it('modifier un champ traduisible marque la traduction « périmée » sans la supprimer, le rétablir l’annule', async () => {
    const id = await publishedPerson();
    await save(id, FR);
    const patch = (body: object, version: number) => admin.call('patch', `/persons/${id}`, body, version);
    await patch({ name: 'RAKOTO II' }, 2).expect(200);
    expect((await fr(id)).isOutdated).toBe(false); // le nom n'est pas traduisible

    await patch({ note: 'Texte source modifié.' }, 3).expect(200);
    expect(await fr(id)).toMatchObject({ isOutdated: true, fields: FR });

    await patch({ note: SOURCE.note }, 4).expect(200);
    expect((await fr(id)).isOutdated).toBe(false);
  });

  it('enregistrer de nouveau la traduction l’aligne sur la source', async () => {
    const id = await publishedPerson();
    await save(id, FR);
    await admin.call('patch', `/persons/${id}`, { note: 'Texte source modifié.' }, 2).expect(200);
    expect((await fr(id)).isOutdated).toBe(true);
    expect((await save(id, FR, 'fr', 1)).body.data.isOutdated).toBe(false);
  });
});

describe('file de travail', () => {
  it('liste les fiches publiées avec l’état de leur traduction, et filtre', async () => {
    const approved = await publishedPerson({ name: 'ANDRIA' });
    const draft = await publishedPerson({ name: 'BE' });
    const stale = await publishedPerson({ name: 'CHARLES' });
    const todo = await publishedPerson({ name: 'DAVIDA' });
    await admin.call('post', '/persons', personBody({ name: 'EDITH BROUILLON' })).expect(201); // jamais publiée : hors file
    await save(approved, FR);
    await admin.call('post', path(approved, 'fr', 'approve')).expect(200);
    await save(draft, FR);
    await save(stale, FR);
    await admin.call('patch', `/persons/${stale}`, { note: 'Changée.' }, 2).expect(200);

    const queue = async (query: string) => (await admin.call('get', `/translations?locale=fr&entityType=person${query}`).expect(200)).body;
    const all = await queue('');
    expect(all.data.map((row: { title: string; reviewStatus: string; isOutdated: boolean }) => [row.title, row.reviewStatus, row.isOutdated])).toEqual([
      ['ANDRIA', 'approved', false],
      ['BE', 'draft', false],
      ['CHARLES', 'draft', true],
      ['DAVIDA', 'missing', false],
    ]);
    expect(all.meta).toMatchObject({ total: 4, page: 1, totalPages: 1 });
    expect((await queue('&status=missing')).data.map((row: { entityId: string }) => row.entityId)).toEqual([todo]);
    expect((await queue('&status=approved')).data).toHaveLength(1);
    expect((await queue('&outdated=true')).data.map((row: { title: string }) => row.title)).toEqual(['CHARLES']);
    expect((await queue('&q=davi')).data).toHaveLength(1);
    expect((await queue('&pageSize=2&page=2')).data.map((row: { title: string }) => row.title)).toEqual(['CHARLES', 'DAVIDA']);
  });

  it('exige une langue traduisible et le droit de voir Fiteny', async () => {
    expect((await admin.call('get', '/translations?locale=mg')).body.code).toBe('LOCALE_IS_SOURCE');
    expect((await admin.call('get', '/translations')).status).toBe(422);
    const viewer = await actorWith(t, api, 'viewer');
    expect((await viewer.call('get', '/translations?locale=fr')).status).toBe(200);
  });
});

describe('suppression', () => {
  it('supprime la traduction sans toucher la fiche source', async () => {
    const id = await publishedPerson();
    await save(id, FR);
    await admin.call('delete', path(id, 'fr')).expect(204);
    expect((await fr(id)).reviewStatus).toBe('missing');
    expect((await admin.call('get', `/persons/${id}`)).body.data).toMatchObject(SOURCE);
    expect((await admin.call('delete', path(id, 'fr'))).status).toBe(404);
  });
});
