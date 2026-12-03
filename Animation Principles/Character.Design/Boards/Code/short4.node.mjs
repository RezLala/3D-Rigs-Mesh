// Lets Node build and pose the characters without a browser (no picture is drawn): "three" is the Character
// Motion Kit's copy with an empty renderer, and the canvases the faces are painted on are stand ins.
// Import this first, then import the character files with await import().
import { registerHooks } from "node:module";
const kit = new URL("../../../../Character%20Motion%20Kit/Preview/vendor/three.module.js", import.meta.url).href;
const shim = "data:text/javascript," + encodeURIComponent(`export * from "${kit}"; export class WebGLRenderer { setSize() {} setClearColor() {} render() {} }`);
registerHooks({
  resolve(spec, context, next) { return spec === "three" ? { url: shim, shortCircuit: true } : next(spec, context); },
  load(url, context, next) { return url.startsWith("file:") && url.endsWith(".js") ? next(url, { ...context, format: "module" }) : next(url, context); },
});
const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "width" || k === "height" ? 2048 : (t[k] ??= any())), apply: () => any(), construct: () => any(), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => any(), createElementNS: () => any() };
globalThis.Path2D = class {};
globalThis.window = { ARGS: "" };
