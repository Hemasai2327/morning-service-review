import { useEffect, useState } from "react";
export function useUrlState() {
  const [query, setQuery] = useState(location.search);
  useEffect(() => {
    const sync = () => setQuery(location.search);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function update(changes: Record<string, string> | null) {
    const next = new URL(location.href);
    if (changes === null) next.search = "";
    else
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.searchParams.set(key, value);
        else next.searchParams.delete(key);
      }
    if (next.search !== location.search) {
      history.pushState(null, "", next);
      setQuery(next.search);
    }
  }
  return { params: new URLSearchParams(query), update };
}
