import { HomeSections } from '../components/HomeSections';
import { load } from '../lib/load';
import { readSite } from './site';

export async function HomeView({ locale }: { locale: string }) {
  const { data, meta } = await load(() => readSite(locale));
  return <HomeSections site={data} meta={meta} locale={locale} />;
}
