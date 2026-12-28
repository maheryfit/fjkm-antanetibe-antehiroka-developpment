import { PLACE_TYPES } from '@fjkm/contracts';
import { useTranslations } from 'use-intl';
import type { Api } from '../../api/client';
import { MapField } from './MapField';
import { PhotoManager } from './PhotoManager';
import { PlaceExtras } from './PlaceExtras';
import { GroupsPanel } from './GroupsPanel';
import { TimelinePanel } from './TimelinePanel';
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
/** Colonne d'années : entre deux années. */
const YEARS: NonNullable<ResourceConfig['filters']> = [
  { param: 'filter[yearFrom]', label: 'yearFrom', type: 'year' },
  { param: 'filter[yearTo]', label: 'yearTo', type: 'year' },
];

export const PERSONS: ResourceConfig = {
  path: '/persons',
  module: 'olona',
  nameOf: (dto) => String(dto.name),
  defaultSort: 'name',
  columns: [{ key: 'name', sortKey: 'name' }, { key: 'roleLabel' }, { key: 'yearsLabel' }],
  filters: [{ param: 'filter[name]', label: 'name' }, { param: 'filter[role]', label: 'roleLabel' }, { param: 'filter[group]', label: 'groupId', options: 'groups' }],
  fields: [
    { key: 'name', kind: 'text', max: 80, required: true },
    { key: 'roleLabel', kind: 'textarea', max: 255 },
    { key: 'groupId', kind: 'select', required: true, options: GROUPS },
    { key: 'yearsLabel', kind: 'text', max: 40 },
    { key: 'note', kind: 'textarea', max: 300 },
  ],
  extras: photos('person'),
  panel: (canEdit) => <GroupsPanel canEdit={canEdit} />,
};

export const PASTORS: ResourceConfig = {
  path: '/pastors',
  module: 'mpitandrina',
  nameOf: (dto) => String(dto.name),
  defaultSort: 'startYear',
  columns: [{ key: 'name', sortKey: 'name' }, { key: 'yearsLabel', sortKey: 'startYear' }],
  filters: [{ param: 'filter[name]', label: 'name' }, ...YEARS],
  fields: [
    { key: 'name', kind: 'text', max: 80, required: true },
    { key: 'yearsLabel', kind: 'text', max: 40 },
    { key: 'startYear', kind: 'year' },
    { key: 'endYear', kind: 'year' },
    { key: 'isCurrent', kind: 'checkbox' },
  ],
  extras: photos('pastor'),
};

/** Mpitendry zava-maneno : les musiciens de la paroisse (droits du module « olona »), listés sur le landing par année de début. */
export const MUSICIANS: ResourceConfig = {
  path: '/musicians',
  module: 'olona',
  nameOf: (dto) => String(dto.name),
  defaultSort: 'startYear',
  columns: [{ key: 'name', sortKey: 'name' }, { key: 'yearsLabel' }, { key: 'startYear', sortKey: 'startYear' }],
  filters: [{ param: 'filter[name]', label: 'name' }, ...YEARS],
  fields: [
    { key: 'name', kind: 'text', max: 80, required: true },
    { key: 'startYear', kind: 'year' },
    { key: 'yearsLabel', kind: 'text', max: 40 },
  ],
  extras: photos('musician'),
};

const entries = (timeline: 'town-church' | 'building', module: 'fiainana' | 'fiangonana', categoryRequired: boolean): ResourceConfig => ({
  path: `/timelines/${timeline}/entries`,
  module,
  nameOf: (dto) => String(dto.label),
  defaultSort: 'sortYear',
  columns: [{ key: 'label', sortKey: 'sortYear' }, { key: 'text', cell: excerpt }],
  filters: [
    { param: 'filter[label]', label: 'label' },
    { param: 'filter[text]', label: 'text' },
    { param: 'filter[category]', label: 'categoryId', options: `categories-${timeline}` },
    ...YEARS,
  ],
  fields: [
    { key: 'label', kind: 'text', max: 30, required: true },
    { key: 'categoryId', kind: 'select', required: categoryRequired, options: categories(timeline) },
    { key: 'text', kind: 'textarea', max: 2000, required: true },
    { key: 'personIds', kind: 'people', options: PEOPLE },
    { key: 'facts', kind: 'list' },
  ],
  extras: photos('timeline_entry'),
  panel: (canEdit) => <TimelinePanel timeline={timeline} canEdit={canEdit} />,
});
export const FIAINANA = entries('town-church', 'fiainana', true);
export const FIANGONANA = entries('building', 'fiangonana', false);

export const DEPARTMENTS: ResourceConfig = {
  path: '/departments',
  module: 'sampana',
  nameOf: (dto) => String(dto.title),
  defaultSort: 'code',
  columns: [{ key: 'code', sortKey: 'code' }, { key: 'title' }, { key: 'foundedYear', sortKey: 'foundedYear' }],
  filters: [{ param: 'filter[code]', label: 'code' }, { param: 'filter[title]', label: 'title' }, ...YEARS],
  fields: [
    { key: 'code', kind: 'text', max: 40, required: true },
    { key: 'name', kind: 'text', max: 80 },
    { key: 'title', kind: 'text', max: 160, required: true },
    { key: 'foundedYear', kind: 'year' },
    { key: 'foundedText', kind: 'text', max: 120 },
    { key: 'info', kind: 'textarea', max: 300 },
    { key: 'blocks', kind: 'blocks' },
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
  filters: [{ param: 'filter[n]', label: 'n', type: 'number' }, { param: 'filter[title]', label: 'title' }, { param: 'filter[when]', label: 'whenLabel' }],
  fields: [
    { key: 'n', kind: 'number', required: true },
    { key: 'title', kind: 'text', max: 80, required: true },
    { key: 'whenLabel', kind: 'text', max: 20 },
    { key: 'leadText', kind: 'textarea', max: 300 },
    { key: 'facts', kind: 'list' },
  ],
  extras: photos('jubilee'),
};

const PlaceType = ({ value }: { value: string }) => useTranslations('admin.content.choice.type')(value);
/** Un lieu dont les coordonnées ne sont pas confirmées le dit dans la liste (texte et signe, pas la couleur seule). */
const PlaceName = ({ dto }: { dto: Dto }) => {
  const t = useTranslations('admin.places');
  return (
    <>
      {String(dto.name)}
      {!dto.coordinatesConfirmed && <span className="badge badge--warn">⚠ {t('unconfirmedShort')}</span>}
    </>
  );
};

export const PLACES: ResourceConfig = {
  path: '/places',
  module: 'toerana',
  actions: { create: 'edit', delete: 'edit' },
  nameOf: (dto) => String(dto.name),
  defaultSort: 'name',
  columns: [
    { key: 'name', sortKey: 'name', cell: (dto) => <PlaceName dto={dto} /> },
    { key: 'type', sortKey: 'type', cell: (dto) => <PlaceType value={String(dto.type)} /> },
    { key: 'address' },
  ],
  filters: [{ param: 'filter[name]', label: 'name' }, { param: 'filter[address]', label: 'address' }, { param: 'filter[type]', label: 'type', choices: PLACE_TYPES }],
  fields: [
    { key: 'name', kind: 'text', max: 120, required: true },
    { key: 'type', kind: 'select', choices: PLACE_TYPES },
    { key: 'address', kind: 'text', max: 255 },
    { key: 'lat', kind: 'number', decimal: true, required: true },
    { key: 'lng', kind: 'number', decimal: true, required: true },
    { key: 'hours', kind: 'text', max: 255 },
    { key: 'notes', kind: 'textarea', max: 500 },
    { key: 'isMain', kind: 'checkbox' },
    { key: 'coordinatesConfirmed', kind: 'checkbox' },
  ],
  preview: (values, set) => (
    <MapField
      lat={String(values.lat ?? '')}
      lng={String(values.lng ?? '')}
      onMove={(position) => {
        set('lat', String(position.lat));
        set('lng', String(position.lng));
      }}
    />
  ),
  extras: (dto) => <PlaceExtras place={dto} />,
};
