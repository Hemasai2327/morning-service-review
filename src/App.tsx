import { useUrlState } from "./hooks/useUrlState";
import { useBrief, useResource } from "./hooks/useBrief";
import { FilterBar, type Bounds } from "./components/Filters";
import {
  HeadlineStats,
  AttentionList,
  AllClearList,
  ServiceTable,
} from "./components/Overview";
import { ServiceDetail } from "./components/Detail";
import { DataQualityPanel } from "./components/DataQualityPanel";
import { ErrorState, EmptyState, LoadingSkeleton } from "./components/States";
import { Separator } from "./components/ui/controls";
import { formatDate } from "./lib/format";
function AppHeader({ bounds, range }: { bounds?: Bounds; range?: Bounds }) {
  return (
    <header>
      <h1>Morning service review</h1>
      <div className="header-meta">
        {range && (
          <span>
            {formatDate(range.from)} – {formatDate(range.to)}
          </span>
        )}
        {bounds && <span>Data through {formatDate(bounds.to)}</span>}
      </div>
    </header>
  );
}
export default function App() {
  const { params, update } = useUrlState();
  const brief = useBrief(params);
  const health = useResource<Bounds>("/api/health");
  const catalog = useResource<{ name: string }[]>("/api/services");
  const data = brief.data;
  const inspect = (name: string) => update({ service: name, q: "" });
  const selected = params.get("service");
  const enabled = params.get("repairs") !== "off";
  return (
    <main>
      <AppHeader bounds={health.data} range={data?.range} />
      {health.data && catalog.data && (
        <FilterBar
          bounds={health.data}
          names={catalog.data.map((row) => row.name)}
          params={params}
          update={update}
        />
      )}
      {health.error ? (
        <ErrorState error={health.error} retry={health.retry} />
      ) : catalog.error ? (
        <ErrorState error={catalog.error} retry={catalog.retry} />
      ) : brief.error ? (
        <ErrorState error={brief.error} retry={brief.retry} />
      ) : !data ? (
        <LoadingSkeleton />
      ) : !data.services.length ? (
        <EmptyState reset={() => update(null)} />
      ) : (
        <>
          <HeadlineStats headline={data.headline} />
          <AttentionList
            selected={Boolean(selected)}
            brief={data}
            inspect={inspect}
          />
          <AllClearList services={data.services} inspect={inspect} />
          <ServiceTable services={data.services} inspect={inspect} />
          {selected && (
            <ServiceDetail service={selected} params={params} brief={data} />
          )}
        </>
      )}
      <Separator />
      <DataQualityPanel
        enabled={enabled}
        count={data?.dataQuality.fixCount}
        change={() => update({ repairs: enabled ? "off" : "on" })}
      />
    </main>
  );
}
