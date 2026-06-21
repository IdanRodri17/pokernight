import React from "react";
import { Composition } from "remotion";
import { FULL_DURATION, Promo, PromoShort, SHORT_DURATION } from "./Promo";

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="Promo"
        component={Promo}
        durationInFrames={FULL_DURATION}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="PromoShort"
        component={PromoShort}
        durationInFrames={SHORT_DURATION}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
