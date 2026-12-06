"use client";
/**
 * Open-source model running inside the browser with WebLLM (WebGPU).
 * No server, no API key, no cost. The model (~1 GB) downloads once and is
 * cached by the browser. If WebGPU isn't available, the app keeps the
 * template draft, so the flow never breaks.
 */
import type { MLCEngineInterface, InitProgressReport } from "@mlc-ai/web-llm";

export const MODEL_ID = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export const MODEL_LABEL = "Qwen2.5 1.5B Instruct (open-source, runs in your browser)";

let engine: MLCEngineInterface | null = null;
let loading: Promise<MLCEngineInterface> | null = null;

export function webGpuAvailable(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

export function llmReady() {
  return engine !== null;
}

export async function loadModel(onProgress?: (p: InitProgressReport) => void): Promise<MLCEngineInterface> {
  if (engine) return engine;
  if (!loading) {
    loading = (async () => {
      const webllm = await import("@mlc-ai/web-llm");
      engine = await webllm.CreateMLCEngine(MODEL_ID, { initProgressCallback: onProgress });
      return engine;
    })().catch((e) => {
      loading = null;
      throw e;
    });
  }
  return loading;
}

export async function rewriteEmail(system: string, user: string): Promise<string> {
  const e = await loadModel();
  const res = await e.chat.completions.create({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0.4,
    max_tokens: 320,
  });
  return (res.choices[0]?.message?.content ?? "").trim().replace(/^subject:.*\n+/i, "");
}
