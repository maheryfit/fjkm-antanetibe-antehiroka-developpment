import type { Api } from '../../api/client';
import { PhotoManager } from './PhotoManager';
import type { Dto, Option, OptionsSource, ResourceConfig } from './config';

const names = async (api: Api, path: string, field: string): Promise<Option[]> =>
  (await api.get<Dto[]>(path)).data.map((item) => ({ value: item.id, label: String(item[field]) }));

const GROUPS: OptionsSource = { key: 'groups', load: (api) => names(api, '/groups', 'title') };
// ponytail: les 100 premiers noms suffisent aujourd'hui (26 olona) ; une recherche côté serveur si la liste grandit.
const PEOPLE: OptionsSource = { key: 'people', load: (api) => names(api, '/persons?pageSize=100&sort=name', 'name') };
const categories = (timeline: string): OptionsSource => ({
  key: `categories-${timeline}`,
  load: async (api) => (await api.get<{ id: string; label: string }[]>(`/timelines/${timeline}/categories`)).data.map((c) => ({ value: c.id, label: c.label })),
});

const photos = (ownerType: Parameters<typeof PhotoManager>[0]['ownerType']): NonNullable<ResourceConfig['extras']> =>
  (dto, canEdit, reload) => <PhotoManager ownerType={ownerType} ownerId={dto.id} photos={(dto.photos as never) ?? []} canEdit={canEdit} onChanged={reload} />;

const excerpt = (dto: Dto) => String(dto.text ?? '').slice(0, 90);

export const PERSONS: ResourceConfig = {
  path: '/persons',
  module: 'olona',
  nameOf: (dto) => String(dto.name),
  defaultSort: 'name',
  columns: [{ key: 'name', sortKey: 'name' }, { key: 'roleLabel' }, { key: 'yearsLabel' }],
  fields: [
    { key: 'name', kind: 'text', max: 80, required: true },
    { key: 'roleLabel', kind: 'textarea', max: 255 },
    { key: 'groupId', kind: 'select', required: true, options: GROUPS },
    { key: 'yearsLabel', kind: 'text', max: 40 },
    { key: 'note', kind: 'textarea', max: 300 },
  ],
  extras: photos('person'),
};

export const PASTORS: ResourceConfig = {
  path: '/pastors',
  module: 'mpitandrina',
  nameOf: (dto) => String(dto.name),
  defaultSort: 'startYear',
  columns: [{ key: 'name', sortKey: 'name' }, { key: 'yearsLabel', sortKey: 'startYear' }],
  fields: [
    { key: 'name', kind: 'text', max: 80, required: true },
    { key: 'yearsLabel', kind: 'text', max: 40 },
    { key: 'startYear', kind: 'number' },
    { key: 'endYear', kind: 'number' },
    { key: 'isCurrent', kind: 'checkbox' },
  ],
  extras: photos('pastor'),
};

const entries = (timeline: 'town-church' | 'building', module: 'fiainana' | 'fiangonana', categoryRequired: boolean): ResourceConfig => ({
  path: `/timelines/${timeline}/entries`,
  module,
  nameOf: (dto) => String(dto.label),
  defaultSort: 'sortYear',
  columns: [{ key: 'label', sortKey: 'sortYear' }, { key: 'text', cell: excerpt }],
  fields: [
    { key: 'label', kind: 'text', max: 30, required: true },
    { key: 'categoryId', kind: 'select', required: categoryRequired, options: categories(timeline) },
    { key: 'text', kind: 'textarea', max: 2000, required: true },
    { key: 'personIds', kind: 'people', options: PEOPLE },
    { key: 'facts', kind: 'list' },
  ],
  extras: photos('timeline_entry'),
});
export const FIAINANA = entries('town-church', 'fiainana', true);
export const FIANGONANA = entries('building', 'fiangonana', false);

export const DEPARTMENTS: ResourceConfig = {
  path: '/departments',
  module: 'sampana',
  nameOf: (dto) => String(dto.title),
  defaultSort: 'code',
  columns: [{ key: 'code', sortKey: 'code' }, { key: 'title' }, { key: 'foundedYear', sortKey: 'foundedYear' }],
  fields: [
    { key: 'code', kind: 'text', max: 40, required: true },
    { key: 'name', kind: 'text', max: 80 },
    { key: 'title', kind: 'text', max: 160, required: true },
    { key: 'foundedYear', kind: 'number' },
    { key: 'foundedText', kind: 'text', max: 120 },
    { key: 'info', kind: 'textarea', max: 300 },
    { key: 'verses', kind: 'verses' },
  ],
  extras: photos('department'),
};

export const JUBILEES: ResourceConfig = {
  path: '/jubilees',
  module: 'jobily',
  nameOf: (dto) => String(dto.title),
  defaultSort: 'n',
  columns: [{ key: 'n', sortKey: 'n' }, { key: 'title' }, { key: 'whenLabel' }],
  fields: [
    { key: 'n', kind: 'number', required: true },
    { key: 'title', kind: 'text', max: 80, required: true },
    { key: 'whenLabel', kind: 'text', max: 20 },
    { key: 'leadText', kind: 'textarea', max: 300 },
    { key: 'facts', kind: 'list' },
  ],
  extras: photos('jubilee'),
};
