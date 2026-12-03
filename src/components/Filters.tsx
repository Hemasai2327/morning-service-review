import { useEffect, useState } from "react";
import { NativeSelect } from "./ui/native-select";
import { Input } from "./ui/input";
import { Button } from "./ui/controls";
import { shiftDay } from "../../core/metrics";
export type Bounds = { from: string; to: string };
type Update = (changes: Record<string, string> | null) => void;
function SearchInput({ query, update }: { query: string; update: Update }) {
  const [text, setText] = useState(query);
  useEffect(() => setText(query), [query]);
  useEffect(() => {
    if (text === query) return;
    const timer = setTimeout(() => update({ q: text }), 200);
    return () => clearTimeout(timer);
  }, [text, query]);
  return (
    <label>
      Find service
      <Input
        value={text}
        maxLength={50}
        onChange={(event) => setText(event.target.value)}
        placeholder="Filter by name"
      />
    </label>
  );
}
function DateRange({
  range,
  bounds,
  update,
}: {
  range: Bounds;
  bounds: Bounds;
  update: Update;
}) {
  const [draft, setDraft] = useState(range);
  useEffect(() => setDraft(range), [range.from, range.to]);
  function edit(key: keyof Bounds, value: string) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    if (
      next.from >= bounds.from &&
      next.to <= bounds.to &&
      next.from <= next.to &&
      next.to
    )
      update(next);
  }
  return (
    <fieldset className="date-tools">
      <legend className="sr-only">Review dates</legend>
      <label>
        From
        <Input
          type="date"
          min={bounds.from}
          max={bounds.to}
          value={draft.from}
          onChange={(event) => edit("from", event.target.value)}
        />
      </label>
      <label>
        Through
        <Input
          type="date"
          min={bounds.from}
          max={bounds.to}
          value={draft.to}
          onChange={(event) => edit("to", event.target.value)}
        />
      </label>
      {draft.from > draft.to && (
        <span role="alert">End date must follow start date.</span>
      )}
      <div className="presets">
        {[7, 14, 30].map((days) => (
          <Button
            key={days}
            onClick={() =>
              update({
                from: [bounds.from, shiftDay(bounds.to, 1 - days)].sort()[1],
                to: bounds.to,
              })
            }
          >
            {days}d
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
export function FilterBar({
  params,
  bounds,
  names,
  update,
}: {
  params: URLSearchParams;
  bounds: Bounds;
  names: string[];
  update: Update;
}) {
  return (
    <div className="filters">
      <label>
        Service
        <NativeSelect
          value={params.get("service") ?? ""}
          onChange={(event) => update({ service: event.target.value })}
        >
          <option value="">All services</option>
          {names.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </NativeSelect>
      </label>
      <DateRange
        range={{
          from: params.get("from") ?? bounds.from,
          to: params.get("to") ?? bounds.to,
        }}
        bounds={bounds}
        update={update}
      />
      <SearchInput query={params.get("q") ?? ""} update={update} />
      <Button onClick={() => update(null)}>Reset</Button>
    </div>
  );
}
