import * as React from "react";

export const H1: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className = "",
  ...p
}) => (
  <h1
    className={["text-2xl font-semibold text-brand font-brand", className].join(
      " "
    )}
    {...p}
  />
);
