import { useState } from "react";
// 640px WebP. The frame is at most ~245 CSS px wide, and the 2400px
// originals cost 1.8 MB for the home page's Largest Contentful Paint image.
// vite.config.ts preloads the hashed portrait URL from the HTML.
import portrait from "../assets/portrait.webp";
import shades from "../assets/portrait-shades.webp";

export const PORTRAIT_SRC = portrait;
export const PORTRAIT_SHADES_SRC = shades;

export function PortraitPhoto({ name }: { name: string }) {
  const [baseFailed, setBaseFailed] = useState(false);
  const [shadesFailed, setShadesFailed] = useState(false);
  return (
    <span className={`portrait-photo${shadesFailed ? " portrait-no-shades" : ""}`}>
      <img
        className="portrait-base"
        src={baseFailed ? "/james.jpg" : portrait}
        alt={name}
        width={640}
        height={640}
        onError={() => setBaseFailed(true)}
      />
      {!shadesFailed && <img
        className="portrait-shades"
        src={shades}
        alt=""
        aria-hidden="true"
        width={640}
        height={640}
        loading="eager"
        onError={() => setShadesFailed(true)}
      />}
    </span>
  );
}
