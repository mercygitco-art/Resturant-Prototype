import React from "react";
import { MarkupRegion } from "./MarkupRegion.jsx";
import { LoadingScreen } from "./LoadingScreen.jsx";

export function SiteChrome({ markup }) {
  return (
    <>
      <MarkupRegion markup={markup[0]} />
      <LoadingScreen />
      {markup.slice(1).map((fragment, index) => (
        <MarkupRegion key={index} markup={fragment} />
      ))}
    </>
  );
}
