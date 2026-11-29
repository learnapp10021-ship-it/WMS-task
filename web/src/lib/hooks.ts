import { useEffect, useRef, useState } from "react";
/* Input pencarian: teks di kotak langsung berubah (terasa instan), tetapi penyaringan/render berat baru jalan setelah jeda mengetik. */
export function useDebouncedInput(committed: string, commit: (v: string) => void, ms = 150) {
  const [val, setVal] = useState(committed), t = useRef<ReturnType<typeof setTimeout> | 0>(0), last = useRef(committed);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  const onChange = (v: string) => { setVal(v); if (t.current) clearTimeout(t.current); t.current = setTimeout(() => { t.current = 0; last.current = v; commit(v); }, ms); };
  /* nilai di luar input berubah (mis. direset): ikuti, kecuali pengguna sedang mengetik */
  useEffect(() => { if (!t.current && committed !== last.current) { last.current = committed; setVal(committed); } }, [committed]);
  return [val, onChange] as const;
}
/* nilai yang "menyusul" setelah jeda; untuk menyaring daftar lokal tanpa state global */
export function useDebounced<T>(v: T, ms = 150): T {
  const [d, setD] = useState(v); useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]); return d;
}
