import React from "react";
import { MarkupRegion } from "./MarkupRegion.jsx";

export function IntroSection({ markup }) {
  return (
    <>
      {markup.map((fragment, index) => (
        <MarkupRegion key={index} markup={fragment} />
      ))}
    </>
  );
}
