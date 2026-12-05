import { useId } from "react";
import { stopIconSvg } from "./stopIcons";

// Ikon halte persis aplikasi: 'halte' = kotak biru BRT, selain itu bus stop
// putih-biru. Tipe diambil dari pesan, lalu dari daftar halte (di komponen induk).
export function StopIcon({ type, title }: { type: string | undefined; title?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const clipId = `clip-${id}`;
  return (
    <span
      className="stopicon"
      aria-hidden="true"
      title={title || (type === "halte" ? "Halte (BRT)" : "Bus Stop")}
      dangerouslySetInnerHTML={{ __html: stopIconSvg(type, clipId) }}
    />
  );
}
