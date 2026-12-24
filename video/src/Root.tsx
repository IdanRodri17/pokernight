import { Composition } from "remotion";

import { FULL, Promo, SHORT, lengthOf } from "./Promo";

const SIZE = { fps: 30, width: 1080, height: 1920 };

export const Root: React.FC = () => (
  <>
    <Composition
      id="Promo"
      component={Promo}
      defaultProps={{ cut: "full" as const }}
      durationInFrames={lengthOf(FULL)}
      {...SIZE}
    />
    <Composition
      id="PromoShort"
      component={Promo}
      defaultProps={{ cut: "short" as const }}
      durationInFrames={lengthOf(SHORT)}
      {...SIZE}
    />
  </>
);
