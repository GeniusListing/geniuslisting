import * as React from "react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-dashed rounded-2xl p-8 text-center">
      <div className="mx-auto mb-2 size-10 rounded-full bg-brand/10" />
      <h3 className="text-lg font-semibold text-brand font-brand">{title}</h3>
      <p className="text-sm text-gray-600">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
