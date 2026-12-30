'use client';
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Header } from './header';
import { LocaleLink as Link, useLocale } from './i18n';
import { sourceListSchema, sourceSummaryListSchema, type PublicSource, type SourceSummary } from '@/lib/api/contracts';
import { normalize } from '@/lib/catalogue';
import { directoryProvinceOrder, sourceInstitution, sourceMunicipality } from '@/lib/source-directory';
import { useApi } from '@/lib/use-api';
import { ApiState } from './api-state';

function groupSources(sources: SourceSummary[]) {
  const groups = new Map<string, SourceSummary[]>();
  for (const source of sources) {
    const institution = sourceInstitution(source.name);
    groups.set(institution, [...(groups.get(institution) ?? []), source]);
  }
  return [...groups];
}

function SourceDetail({ source }: { source: PublicSource }) {
  const { t, date } = useLocale();
  const report = source.report;
  const stale = report?.last_success ? Date.now() - Date.parse(report.last_success) > 48 * 3600000 : true;
  return <div className="source-detail">
    <strong className="source-detail-title">{t(source.name)}</strong>
    <p><strong>{t(source.refreshMode === 'recurring' ? 'Actualización automática' : source.refreshMode === 'manual' ? 'Consulta manual' : 'Ficha histórica')}</strong></p>
    <p>{t(source.coverage)}</p>
    {source.refreshMode === 'recurring' ? <p><strong>{t('Última importación con datos:')}</strong> {report?.last_success ? date(report.last_success, { dateStyle: 'medium', timeStyle: 'short' }) : t('Todavía no registrada')}{stale ? ' · ' + t('Pendiente de actualizar') : ''}<br />
      <strong>{t('Último intento:')}</strong> {report ? date(report.attemptedAt, { dateStyle: 'medium', timeStyle: 'short' }) : t('No registrado')}<br />
      <strong>{t('Resultado:')}</strong> {t(!report ? 'Sin consultar' : report.status === 'ok' ? 'Correcto' : report.status === 'partial' ? 'Parcial · {count} incidencias' : 'No se pudo actualizar; se conservan las fichas anteriores', { count: report?.warningCount ?? 0 })}
      {report && <><br /><strong>{t('Fichas en el último intento:')}</strong> {report.count}</>}
    </p> : <p>{t(source.refreshMode === 'manual' ? 'Consulta el portal oficial para conocer sus nuevas convocatorias.' : 'Esta fuente documenta convocatorias anteriores y no se consulta periódicamente.')}</p>}
    <a className="back-link" href={source.url} target="_blank" rel="noopener noreferrer">{t('Consultar fuente oficial')} <ArrowUpRight size={14}/></a>
  </div>;
}

function SourceDetails({ ids }: { ids: string[] }) {
  const { t } = useLocale();
  const { data, loading, error, retry } = useApi(`/sources?${ids.map(id => `id=${encodeURIComponent(id)}`).join('&')}`, sourceListSchema);
  if (error) return <div className="source-detail" role="alert"><p>{t('No hemos podido cargar los datos.')}</p><button type="button" onClick={retry}>{t('Volver a intentar')}</button></div>;
  if (loading || !data) return <p className="source-detail" role="status">{t('Cargando datos…')}</p>;
  return data.sources.map(source => <SourceDetail key={source.id} source={source} />);
}

function SourceGroup({ institution, sources, municipal = false }: { institution: string; sources: SourceSummary[]; municipal?: boolean }) {
  const { t } = useLocale();
  // Details stay mounted after the first opening, so reopening does not refetch.
  const [opened, setOpened] = useState(false);
  const Heading = municipal ? 'h4' : 'h3';
  return <section className="detail-section source-group">
    <Heading>{t(institution)}</Heading>
    <details onToggle={event => { if (event.currentTarget.open) setOpened(true); }}>
      <summary>{t('Ver cobertura y enlaces verificados')} · {sources.length}</summary>
      {opened && <SourceDetails ids={sources.map(source => source.id)} />}
    </details>
  </section>;
}

export function SourcesView() {
  const { data, loading, error, retry } = useApi('/sources?view=summary', sourceSummaryListSchema);
  const { t, locale } = useLocale();
  const [search, setSearch] = useState('');
  const grouped = useMemo(() => groupSources(data?.sources ?? [])
    .filter(([institution, sources]) => normalize(`${t(institution)} ${sources.map(source => t(source.name)).join(' ')}`).includes(normalize(search.trim())))
    .sort(([first], [second]) => t(first).localeCompare(t(second), locale)), [data?.sources, search, t, locale]);
  const institutions = grouped.filter(([name]) => !sourceMunicipality(name));
  const municipalities = grouped.filter(([name]) => sourceMunicipality(name));
  const showBilbao = !search.trim() || normalize('Ayuntamiento de Bilbao avisos 116371').includes(normalize(search.trim()));

  return <>
    <Header />
    <main className="shell detail" id="contenido">
      <Link href="/" className="back-link"><ArrowLeft size={15}/>{t('Volver al buscador')}</Link>
      <h1>{t('Fuentes y cobertura')}</h1>
      <p className="detail-note">{t('Las fuentes con actualización automática se consultan una vez al día. Las fichas históricas se conservan sin volver a consultar su convocatoria concreta. La cobertura sigue siendo parcial.')}</p>
      <ApiState loading={loading} error={error} retry={retry} />
      {data && <>
        <label className="source-search-label" htmlFor="source-search">{t('Buscar organismo o fuente')}</label>
        <input id="source-search" className="source-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t('Escribe para buscar…')} />
        <p className="detail-note">{t('Los nombres agrupan entidades. Abre cada una para ver qué procesos concretos cubre cada conector; una ficha específica no implica cobertura completa de la entidad.')}</p>
        {institutions.length > 0 && <section className="source-directory-section">
          <h2>{t('Instituciones públicas')}</h2>
          {institutions.map(([institution, sources]) => <SourceGroup key={institution} institution={institution} sources={sources} />)}
        </section>}
        {(municipalities.length > 0 || showBilbao) && <section className="source-directory-section">
          <h2>{t('Ayuntamientos y pueblos por provincia')}</h2>
          {directoryProvinceOrder.map(province => {
            const entries = municipalities.filter(([name]) => sourceMunicipality(name)?.province === province);
            if (!entries.length && !(province === 'Bizkaia' && showBilbao)) return null;
            return <section className="source-province" key={province}>
              <h3>{t(province)}</h3>
              {entries.map(([institution, sources]) => <SourceGroup key={institution} institution={institution} sources={sources} municipal />)}
              {province === 'Bizkaia' && showBilbao && <section className="detail-section source-group">
                <h4>{t('Ayuntamiento de Bilbao')}</h4>
                <details>
                  <summary>{t('Ver cobertura y enlaces verificados')} · {t('Consulta manual')}</summary>
                  <div className="source-detail">
                    <p>{t('El portal OPE del Ayuntamiento de Bilbao no permite la importación automática. Consulta allí sus avisos y comprueba las bases de cada proceso.')}</p>
                    <p><a className="back-link" href="https://ope.bilbao.eus/open/es/avisos/listado" target="_blank" rel="noopener noreferrer">{t('Avisos del Ayuntamiento de Bilbao')} <ArrowUpRight size={14}/></a></p>
                    <p><a className="back-link" href="https://ope.bilbao.eus/open/es/avisos/listado/116371" target="_blank" rel="noopener noreferrer">{t('Aviso 116371')} <ArrowUpRight size={14}/></a></p>
                  </div>
                </details>
              </section>}
            </section>;
          })}
        </section>}
        {!institutions.length && !municipalities.length && !showBilbao && <p>{t('No hay fuentes con ese nombre.')}</p>}
      </>}
      <section className="detail-section"><h2>{t('Cómo interpretar las fichas')}</h2>{['Los temarios se enlazan al documento oficial. Cuando se reconoce su estructura, mostramos también los temas extraídos; comprueba el original para consultar todos los apartados y las posibles correcciones. Un enlace a una guía general no sustituye al programa de una convocatoria concreta.', 'Si no podemos extraer una titulación, un idioma o una fecha con suficiente claridad, lo indicamos como pendiente de comprobar. No calculamos plazos relativos contando días hábiles ni convertimos automáticamente perfiles lingüísticos en niveles europeos.', 'Las fichas antiguas se conservan si una fuente deja de responder. La fecha de consulta permite identificar información que puede necesitar actualización.'].map(key => <p key={key}>{t(key)}</p>)}</section>
    </main>
  </>;
}
