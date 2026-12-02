import { useEffect, useState } from "react";
import type { buildBrief } from "../../core/brief";
export type Brief = ReturnType<typeof buildBrief>;
export function useResource<T>(url: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    url: string;
    data?: T;
    error?: string;
  }>({ url: "" });
  useEffect(() => {
    const controller = new AbortController();
    setResult({ url });
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error((await response.json()).error);
        return response.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ url, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ url, error: error.message });
      });
    return () => controller.abort();
  }, [url, attempt]);
  const current = result.url === url ? result : { url };
  return {
    ...current,
    loading: !current.error && !current.data,
    retry: () => setAttempt((value) => value + 1),
  };
}
export const useBrief = (params: URLSearchParams) =>
  useResource<Brief>("/api/brief?" + params);
