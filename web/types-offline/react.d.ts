// Tipe minimal HANYA untuk typecheck tanpa npm install. Build normal memakai @types/react.
declare module "react" {
  export type ReactNode = any;
  export function useState<T>(v: T | (() => T)): [T, (v: T | ((p: T) => T)) => void];
  export function useEffect(f: () => void | (() => void), d?: unknown[]): void;
  export function useLayoutEffect(f: () => void | (() => void), d?: unknown[]): void;
  export function useRef<T>(v: T): { current: T };
  export function useRef<T>(v: T | null): { current: T | null };
  export function useMemo<T>(f: () => T, d: unknown[]): T;
  export function useDeferredValue<T>(v: T): T;
  export function useSyncExternalStore<T>(s: (cb: () => void) => () => void, g: () => T): T;
  export type ComponentType<P = any> = (p: P) => any;
  export function lazy<T extends ComponentType<any>>(f: () => Promise<{ default: T }>): T;
  export const Suspense: (p: { fallback?: any; children?: any; key?: string | number }) => any;
  export class Component<P = any, S = any> {
    constructor(p: P);
    props: P;
    state: S;
    setState(s: Partial<S>): void;
  }
  export const StrictMode: (p: { children?: any }) => any;
}
declare module "react-dom/client" { export function createRoot(e: Element): { render(n: any): void }; }
declare module "react-dom" { export function flushSync(f: () => void): void; }
declare module "react/jsx-runtime" { export const jsx: any; export const jsxs: any; export const Fragment: any; }
declare namespace JSX {
  type Element = any;
  interface IntrinsicAttributes { key?: string | number }
  interface ElementChildrenAttribute { children: {} }
  // Komponen kelas (ErrorBoundary): props diambil dari properti `props`, `key` selalu boleh.
  interface ElementAttributesProperty { props: {} }
  interface IntrinsicClassAttributes<T> { key?: string | number }
  type H = (e: any) => void;
  interface P { onClick?: H; onChange?: H; onInput?: H; onKeyDown?: H; ref?: any; key?: string | number; children?: any; [k: string]: any }
  interface IntrinsicElements { [tag: string]: P }
}
