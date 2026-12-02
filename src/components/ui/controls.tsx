import type { ComponentProps, ReactNode } from "react";
export function Button(props: ComponentProps<"button">) {
  return <button type="button" {...props} />;
}
export function Badge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>;
}
export function Switch(props: ComponentProps<"input">) {
  return <input {...props} type="checkbox" role="switch" />;
}
export function Separator() {
  return <hr />;
}
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <span title={label} aria-label={label}>
      {children}
    </span>
  );
}
