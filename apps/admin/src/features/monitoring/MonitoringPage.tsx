/* Screen of the back office prototype (fjkm-backoffice/src/monitor.js), fed with API data. */
import {
  MONITOR_BOUNDS,
  MONITOR_RANGES,
  canDo,
  monitorSettingsSchema,
  type MonitorCheckDto,
  type MonitorDayDto,
  type MonitorIncidentDto,
  type MonitorRange,
  type MonitorReason,
  type MonitorResponseTimesDto,
  type MonitorSettings,
  type MonitorStatus,
  type MonitorSummaryDto,
} from '@fjkm/contracts';
import { Button, ResponsiveTable, useToast, type Column } from '@fjkm/ui';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BarElement, ChartConfiguration } from 'chart.js';
import { useState, type FormEvent } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { CHART } from '../../config/charts';
import { DEFAULT_PAGE_SIZE } from '../../config/pagination';
import { ColumnFilters, filled, type FilterSpec, type FilterValues } from '../ColumnFilters';
import { Pagination } from '../Pagination';
import { ChartFigure } from '../dashboard/charts/ChartFigure';
import { Sparkline } from '../dashboard/charts/Sparkline';
import { gridColor, motionOptions, seriesColor, statusColor, surfaceColor, textColor } from '../dashboard/charts/theme';
import styles from '../manage.module.css';

const ICONS: Record<MonitorStatus, string> = { ok: 'm1.5 5.2 2.3 2.3 4.7-5', degraded: 'M5 1.2 9 8.6H1L5 1.2Z', down: 'm2 2 6 6M8 2 2 8' };
const BADGES: Record<MonitorStatus, string> = { ok: 'badge badge--ok', degraded: 'badge badge--warn', down: 'badge badge--bad' };
const GLYPHS: Record<MonitorStatus, string> = { ok: '', degraded: '!', down: '×' };
const STRIP_RATIO = 14;

const Icon = ({ status }: { status: MonitorStatus }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <path d={ICONS[status]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

interface Draft {
  enabled: boolean;
  slowMs: string;
  uptimeMin: string;
  sslDays: string;
  emails: string;
}
const draftOf = ({ thresholds, alerts }: MonitorSettings): Draft => ({
  enabled: alerts.enabled,
  slowMs: String(thresholds.slowMs),
  uptimeMin: String(thresholds.uptimeMin),
  sslDays: String(thresholds.sslDays),
  emails: alerts.emails.join(', '),
});
const THRESHOLDS = [
  { key: 'slowMs', label: 'slowMs', step: 50 },
  { key: 'uptimeMin', label: 'uptimeMin', step: 0.1 },
  { key: 'sslDays', label: 'sslThreshold', step: 1 },
] as const;

/** Santé du site (BO-60 à BO-68). */
export function MonitoringPage() {
  const t = useTranslations('admin.monitor');
  const bounds = useTranslations('admin.filters');
  const reasons = useTranslations('common.monitorReason');
  const common = useTranslations('common');
  const format = useFormatter();
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { api, me } = useAuth();
  const edit = canDo(me?.permissions, 'monitor', 'edit');
  const [range, setRange] = useState<MonitorRange>('24h');
  const [running, setRunning] = useState<readonly string[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});

  const read = <T,>(path: string) => ({ queryKey: ['monitor', path], queryFn: ({ signal }: { signal: AbortSignal }) => api.get<T>(`/monitoring/${path}`, { signal }) });
  const summary = useQuery(read<MonitorSummaryDto>('summary')).data?.data;
  const days = useQuery(read<MonitorDayDto[]>('days')).data?.data;
  const times = useQuery({ ...read<MonitorResponseTimesDto>(`response-times?range=${range}`), placeholderData: keepPreviousData }).data?.data;
  const checks = useQuery(read<MonitorCheckDto[]>('checks'));
  const [incidentList, setIncidentList] = useState({ page: 1, pageSize: DEFAULT_PAGE_SIZE, columns: {} as FilterValues });
  const incidentSpecs: FilterSpec[] = [
    { param: 'from', label: bounds('from'), type: 'date' },
    { param: 'to', label: bounds('to'), type: 'date' },
    { param: 'filter[severity]', label: t('column.severity'), type: 'select', options: (['degraded', 'down'] as const).map((value) => ({ value, label: t(`status.${value}`) })) },
    { param: 'filter[check]', label: t('column.name'), type: 'select', options: (checks.data?.data ?? []).map((check) => ({ value: check.key, label: check.name })) },
    { param: 'status', label: t('column.state'), type: 'select', options: [{ value: 'open', label: bounds('open') }, { value: 'resolved', label: bounds('closed') }] },
  ];
  const incidentFilled = filled(incidentSpecs, incidentList.columns);
  // Sans dates choisies, l'API montre les 30 derniers jours ; avec des dates, tout l'historique est ouvert.
  const incidentQuery = new URLSearchParams({
    ...incidentFilled,
    ...((incidentFilled.from || incidentFilled.to) && { range: '0' }),
    page: String(incidentList.page),
    pageSize: String(incidentList.pageSize),
  }).toString();
  const found = useQuery({ ...read<MonitorIncidentDto[]>(`incidents?${incidentQuery}`), placeholderData: keepPreviousData }).data;
  const incidents = found?.data;
  const incidentMeta = found?.meta as { total: number; totalPages: number } | undefined;
  const settings = useQuery(read<MonitorSettings>('settings')).data;

  const date = (value: string) => format.dateTime(new Date(value), { dateStyle: 'medium', timeStyle: 'short' });
  const day = (value: string) => format.dateTime(new Date(`${value}T00:00:00Z`), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const percent = (value: number | null) => (value === null ? '—' : `${format.number(value, { maximumFractionDigits: 2 })} %`);
  const reason = (summaryText: string) => {
    const [code, value = ''] = summaryText.split(':');
    return reasons(code as MonitorReason, { value });
  };
  const badge = (status: MonitorStatus) => (
    <span className={BADGES[status]}>
      <Icon status={status} />
      {t(`status.${status}`)}
    </span>
  );

  async function run(keys: string[]) {
    setRunning(keys);
    try {
      for (const key of keys) await api.post(`/monitoring/checks/${key}/run`);
      toast({ text: t('checked') });
    } catch (error) {
      toast({ text: errorText(error) });
    } finally {
      setRunning([]);
      void queries.invalidateQueries({ queryKey: ['monitor'] });
    }
  }

  const form = draft ?? (settings ? draftOf(settings.data) : null);
  const change = (patch: Partial<Draft>) => form && setDraft({ ...form, ...patch });

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form || !settings) return;
    const parsed = monitorSettingsSchema.safeParse({
      thresholds: { slowMs: Number(form.slowMs), uptimeMin: Number(form.uptimeMin), sslDays: Number(form.sslDays) },
      alerts: { enabled: form.enabled, emails: form.emails.split(',').map((email) => email.trim()).filter(Boolean) },
    });
    if (!parsed.success) {
      const found: Partial<Record<keyof Draft, string>> = {};
      for (const { path } of parsed.error.issues) {
        const field = path[1] as keyof Draft;
        const bounds = THRESHOLDS.find((threshold) => threshold.key === field);
        found[field] = bounds ? t('bounds', MONITOR_BOUNDS[bounds.key]) : t('emailsInvalid');
      }
      setErrors(found);
      return;
    }
    setErrors({});
    try {
      await api.put('/monitoring/settings', parsed.data, { ifMatch: (settings.meta as { version: number }).version });
      toast({ text: t('saved') });
      setDraft(null);
      void queries.invalidateQueries({ queryKey: ['monitor'] });
    } catch (error) {
      toast({ text: errorText(error) });
    }
  }

  const status = summary?.status ?? null;
  const failing = (checks.data?.data ?? []).filter((check) => check.last && check.last.status !== 'ok').map((check) => check.name);
  const disturbed = (days ?? []).filter((entry) => entry.status === 'down').length;
  const slowed = (days ?? []).filter((entry) => entry.status === 'degraded').length;

  const pointLabel = (ts: string) =>
    format.dateTime(new Date(ts), range === '24h' ? { hour: '2-digit', minute: '2-digit' } : range === '7d' ? { day: 'numeric', month: 'short', hour: '2-digit' } : { day: 'numeric', month: 'short' });
  const points = times?.points ?? [];
  const lineConfig: ChartConfiguration<'line'> = {
    type: 'line',
    data: {
      labels: points.map((point) => pointLabel(point.ts)),
      datasets: [
        { label: t('responseTimes'), data: points.map((point) => point.ms), borderColor: seriesColor(0), backgroundColor: seriesColor(0), borderWidth: CHART.lineWidth, tension: CHART.lineTension },
        { label: t('threshold', { value: times?.slowMs ?? 0 }), data: points.map(() => times?.slowMs ?? 0), borderColor: statusColor('degraded'), borderDash: [6, 5], borderWidth: CHART.lineWidth, pointRadius: 0 },
      ],
    },
    options: {
      responsive: true,
      aspectRatio: 3.5,
      interaction: { mode: 'index', intersect: false },
      scales: { x: { grid: { display: false }, ticks: { color: textColor(), maxRotation: 0, autoSkip: true } }, y: { beginAtZero: true, grid: { color: gridColor() }, ticks: { color: textColor() } } },
      plugins: { legend: { position: 'top', align: 'start', labels: { color: textColor() } } },
      ...motionOptions(),
    },
  };

  const strip = days ?? [];
  const stripConfig: ChartConfiguration<'bar'> = {
    type: 'bar',
    data: {
      labels: strip.map((entry) => day(entry.date)),
      datasets: [{ label: t('daily'), data: strip.map(() => 1), backgroundColor: strip.map((entry) => (entry.status ? statusColor(entry.status) : gridColor())), borderRadius: 4, categoryPercentage: 1, barPercentage: 0.85 }],
    },
    options: {
      responsive: true,
      aspectRatio: STRIP_RATIO,
      scales: { x: { display: false }, y: { display: false, min: 0, max: 1 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          callbacks: {
            label: (item) => {
              const found = strip[item.dataIndex]?.status;
              return found ? t(`status.${found}`) : t('noData');
            },
          },
        },
      },
      ...motionOptions(),
    },
    // Jamais la couleur seule : un signe sur les jours perturbés.
    plugins: [
      {
        id: 'glyph',
        afterDatasetsDraw(chart) {
          const context = chart.ctx;
          context.save();
          context.fillStyle = surfaceColor();
          context.textAlign = 'center';
          context.textBaseline = 'middle';
          chart.getDatasetMeta(0).data.forEach((element, index) => {
            const entry = strip[index]?.status;
            const center = (element as BarElement).getCenterPoint(false);
            if (entry && center.x !== null && center.y !== null) context.fillText(GLYPHS[entry], center.x, center.y);
          });
          context.restore();
        },
      },
    ],
  };

  const checkColumns: Column<MonitorCheckDto>[] = [
    {
      key: 'name',
      header: t('column.name'),
      cell: (row) => (
        <>
          <b>{row.name}</b>
          <small className="mono">{row.target}</small>
        </>
      ),
    },
    { key: 'state', header: t('column.state'), cell: (row) => (row.last ? badge(row.last.status) : t('noData')) },
    { key: 'ms', header: t('column.response'), cell: (row) => (row.last?.responseMs == null ? '—' : `${format.number(row.last.responseMs)} ms`) },
    { key: 'uptime', header: t('column.month'), cell: (row) => percent(row.uptime30d) },
    { key: 'last', header: t('column.lastCheck'), cell: (row) => (row.last ? date(row.last.ts) : '—') },
    ...(edit
      ? [
          {
            key: 'run',
            header: t('column.action'),
            cell: (row: MonitorCheckDto) => (
              <Button variant="secondary" size="sm" disabled={running.includes(row.key)} onClick={() => void run([row.key])}>
                {t('run')}
              </Button>
            ),
          },
        ]
      : []),
  ];
  const incidentColumns: Column<MonitorIncidentDto>[] = [
    { key: 'start', header: t('column.start'), cell: (row) => date(row.startedAt) },
    { key: 'severity', header: t('column.severity'), cell: (row) => badge(row.severity) },
    { key: 'target', header: t('column.name'), cell: (row) => row.checkName },
    { key: 'cause', header: t('column.cause'), cell: (row) => reason(row.summary) },
    {
      key: 'duration',
      header: t('column.duration'),
      cell: (row) => (row.endedAt ? t('minutes', { minutes: Math.round((Date.parse(row.endedAt) - Date.parse(row.startedAt)) / 60_000) }) : t('open')),
    },
  ];

  const error = checks.error;
  return (
    <>
      {edit && (
        <div className="ph__act">
          <Button variant="primary" disabled={running.length > 0 || !checks.data?.data.length} onClick={() => void run((checks.data?.data ?? []).map((check) => check.key))}>
            {t('runAll')}
          </Button>
        </div>
      )}
      {error && (
        <div className={styles.alert} role="alert">
          <span>{errorText(error)}</span>
          <Button variant="secondary" size="sm" onClick={() => void queries.invalidateQueries({ queryKey: ['monitor'] })}>
            {common('error.retry')}
          </Button>
        </div>
      )}
      {summary && (
        <section className={`banner banner--${status ?? 'none'}`} aria-live="polite">
          <span className="banner__i">{status && <Icon status={status} />}</span>
          <div>
            <b>{t(`banner.${status ?? 'none'}`)}</b>
            <span>{[failing.join(', '), summary.lastCheckedAt ? t('lastCheck', { date: date(summary.lastCheckedAt) }) : ''].filter(Boolean).join(' · ')}</span>
          </div>
        </section>
      )}
      {summary && (
        <div className="sc-grid sc-grid--4">
          <article className="sc">
            <h2 className="sc__l">{t('uptime')}</h2>
            <div className="sc__row">
              <div className="sc__v">{percent(summary.uptime30d)}</div>
              <div className="spark">
                <Sparkline label={t('uptime')} values={strip.map((entry) => entry.downMinutes)} />
              </div>
            </div>
            <div className="sc__f">
              <span className="sc__c">{t('downMinutes', { minutes: summary.downMinutes, target: settings?.data.thresholds.uptimeMin ?? 0 })}</span>
            </div>
          </article>
          <article className="sc">
            <h2 className="sc__l">{t('average')}</h2>
            <div className="sc__row">
              <div className="sc__v">
                {summary.avgMs === null ? '—' : format.number(summary.avgMs)} <span className="sc__u">{t('unitMs')}</span>
              </div>
              <div className="spark">
                <Sparkline label={t('average')} values={strip.map((entry) => entry.avgMs ?? 0)} />
              </div>
            </div>
            <div className="sc__f">
              <span className="sc__c">{t('p95', { value: summary.p95Ms ?? 0 })}</span>
            </div>
          </article>
          <article className="sc">
            <h2 className="sc__l">{t('ssl')}</h2>
            <div className="sc__row">
              <div className="sc__v">
                {summary.sslDaysLeft ?? '—'} <span className="sc__u">{t('days')}</span>
              </div>
            </div>
            <div className="sc__f">
              {summary.sslDaysLeft !== null && settings && (
                <span className={`delta delta--${summary.sslDaysLeft > settings.data.thresholds.sslDays ? 'good' : 'bad'}`}>
                  {summary.sslDaysLeft > settings.data.thresholds.sslDays ? t('sslOk') : t('sslRenew')}
                </span>
              )}
            </div>
          </article>
          <article className="sc">
            <h2 className="sc__l">{t('badDays')}</h2>
            <div className="sc__row">
              <div className="sc__v">{disturbed + slowed}</div>
            </div>
            <div className="sc__f">
              <span className={`delta delta--${disturbed ? 'bad' : 'flat'}`}>{t('downDays', { count: disturbed })}</span>
              <span className="sc__c">{t('slowDays', { count: slowed })}</span>
            </div>
          </article>
        </div>
      )}

      <section className="card chart">
        <header className="chart__h">
          <h2>{t('responseTimes')}</h2>
          <div className="seg seg--sm" role="group" aria-label={t('period')}>
            {MONITOR_RANGES.map((key) => (
              <button key={key} type="button" aria-pressed={range === key} onClick={() => setRange(key)}>
                {t(`range.${key}`)}
              </button>
            ))}
          </div>
        </header>
        <ChartFigure
          label={t('responseTimes')}
          summary={t('threshold', { value: times?.slowMs ?? 0 })}
          config={lineConfig as ChartConfiguration}
          columns={[t('column.date'), t('column.response')]}
          rows={points.map((point) => [pointLabel(point.ts), `${point.ms} ms`])}
        />
      </section>

      <section className="card chart mgap">
        <header className="chart__h">
          <div>
            <h2>{t('daily')}</h2>
            <p className="chart__sub">{t('dailySub')}</p>
          </div>
          <ul className="legend legend--inline">
            {(['ok', 'degraded', 'down'] as const).map((key) => (
              <li key={key}>{badge(key)}</li>
            ))}
          </ul>
        </header>
        <ChartFigure
          label={t('daily')}
          summary={`${t('downDays', { count: disturbed })}, ${t('slowDays', { count: slowed })}`}
          config={stripConfig as ChartConfiguration}
          columns={[t('column.date'), t('column.state'), t('column.downtime'), t('column.average')]}
          rows={strip.map((entry) => [day(entry.date), entry.status ? t(`status.${entry.status}`) : t('noData'), entry.downMinutes, entry.avgMs ?? '—'])}
        />
      </section>

      <div className="two">
        <section className="card">
          <h2 className="h2">{t('checks')}</h2>
          {checks.data && <ResponsiveTable caption={t('checks')} columns={checkColumns} rows={checks.data.data} rowKey={(row) => row.key} />}
        </section>
        <section className="card">
          <h2 className="h2">{t('alerts')}</h2>
          <p className="chart__sub">{t('alertsSub')}</p>
          {form && (
            <form className="mform" noValidate onSubmit={(event) => void save(event)}>
              <fieldset className="mform__set" disabled={!edit}>
                <label className="chk">
                  <input type="checkbox" checked={form.enabled} onChange={(event) => change({ enabled: event.target.checked })} />
                  <span>{t('enabled')}</span>
                </label>
                {THRESHOLDS.map(({ key, label, step }) => (
                  <div key={key} className={errors[key] ? 'fld is-bad' : 'fld'}>
                    <label htmlFor={`monitor-${key}`}>{t(label)}</label>
                    <input id={`monitor-${key}`} type="number" {...MONITOR_BOUNDS[key]} step={step} value={form[key]} onChange={(event) => change({ [key]: event.target.value })} />
                    {errors[key] && (
                      <small className="err" role="alert">
                        {errors[key]}
                      </small>
                    )}
                  </div>
                ))}
                <div className={errors.emails ? 'fld is-bad' : 'fld'}>
                  <label htmlFor="monitor-emails">{t('emails')}</label>
                  <input id="monitor-emails" type="text" autoComplete="off" value={form.emails} onChange={(event) => change({ emails: event.target.value })} />
                  <small className="help">{t('emailsHelp')}</small>
                  {errors.emails && (
                    <small className="err" role="alert">
                      {errors.emails}
                    </small>
                  )}
                </div>
                {edit && (
                  <div className="mform__f">
                    <Button variant="secondary" type="button" onClick={() => (setDraft(null), setErrors({}))}>
                      {t('reset')}
                    </Button>
                    <Button variant="primary" type="submit">
                      {t('save')}
                    </Button>
                  </div>
                )}
              </fieldset>
            </form>
          )}
        </section>
      </div>

      <section className="card mgap">
        <h2 className="h2">{t('incidents')}</h2>
        <ColumnFilters
          specs={incidentSpecs}
          values={incidentList.columns}
          onChange={(param, value) => setIncidentList((current) => ({ ...current, page: 1, columns: { ...current.columns, [param]: value } }))}
          onReset={() => setIncidentList((current) => ({ ...current, page: 1, columns: {} }))}
        />
        {incidents &&
          (incidents.length === 0 ? (
            <p className={styles.hint}>{t('noIncident')}</p>
          ) : (
            <ResponsiveTable caption={t('incidents')} columns={incidentColumns} rows={incidents} rowKey={(row) => row.id} />
          ))}
        <Pagination
          page={incidentList.page}
          totalPages={incidentMeta?.totalPages ?? 1}
          total={incidentMeta?.total ?? 0}
          pageSize={incidentList.pageSize}
          onPage={(page) => setIncidentList((current) => ({ ...current, page }))}
          onPageSize={(pageSize) => setIncidentList((current) => ({ ...current, page: 1, pageSize }))}
        />
      </section>
    </>
  );
}
