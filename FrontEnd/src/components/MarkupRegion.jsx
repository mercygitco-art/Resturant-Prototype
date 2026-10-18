import React from "react";

export function MarkupRegion({ markup }) {
  return (
    <div
      className="react-markup-region"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
