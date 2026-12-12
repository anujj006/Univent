import { useEffect } from "react";
import Hero52 from "@/components/originkit/hero-52";
import { stitchBodyHtml } from "./stitch-content";
import { stitchScript } from "./stitch-script";

export default function App() {
  useEffect(() => {
    const el = document.createElement("script");
    el.textContent = stitchScript;
    document.body.appendChild(el);
    return () => {
      document.body.removeChild(el);
    };
  }, []);

  return (
    <>
      <Hero52 />
      <div dangerouslySetInnerHTML={{ __html: stitchBodyHtml }} />
    </>
  );
}