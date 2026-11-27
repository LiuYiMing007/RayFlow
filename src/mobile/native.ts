/** The iOS host only exposes local project storage and the system share sheet. */
interface NativeBridge {
  postMessage(message: Record<string, unknown>): Promise<unknown>;
}
declare global {
  interface Window {
    webkit?: { messageHandlers?: { rayflow?: NativeBridge } };
  }
}
export function isIOSApp(): boolean {
  return (
    location.protocol === "rayflow:" &&
    !!window.webkit?.messageHandlers?.rayflow
  );
}
export async function nativeRequest<T>(
  message: Record<string, unknown>,
): Promise<T> {
  const bridge = window.webkit?.messageHandlers?.rayflow;
  if (!isIOSApp() || !bridge) throw new Error("iOS 本机服务不可用");
  return (await bridge.postMessage(message)) as T;
}
