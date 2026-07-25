"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";

type Stage = "idle" | "ready" | "processing" | "done" | "error";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://127.0.0.1:8000";

const ACCEPT = "image/jpeg,image/png,image/webp,image/bmp";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const revoke = useCallback((url: string | null) => {
    if (url) URL.revokeObjectURL(url);
  }, []);

  const reset = useCallback(() => {
    revoke(previewUrl);
    revoke(resultUrl);
    setFile(null);
    setPreviewUrl(null);
    setResultUrl(null);
    setStage("idle");
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }, [previewUrl, resultUrl, revoke]);

  const pickFile = useCallback(
    (next: File | null) => {
      if (!next) return;
      if (!next.type.startsWith("image/")) {
        setError("Envie uma imagem (JPEG, PNG, WebP ou BMP).");
        setStage("error");
        return;
      }
      if (next.size > 15 * 1024 * 1024) {
        setError("Arquivo muito grande. Máximo: 15 MB.");
        setStage("error");
        return;
      }

      revoke(previewUrl);
      revoke(resultUrl);
      setFile(next);
      setPreviewUrl(URL.createObjectURL(next));
      setResultUrl(null);
      setError(null);
      setStage("ready");
    },
    [previewUrl, resultUrl, revoke],
  );

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragOver(false);
      const dropped = event.dataTransfer.files?.[0] ?? null;
      pickFile(dropped);
    },
    [pickFile],
  );

  const processImage = useCallback(async () => {
    if (!file) return;
    setStage("processing");
    setError(null);

    const form = new FormData();
    form.append("file", file);

    try {
      const response = await fetch(`${API_URL}/api/remove-bg`, {
        method: "POST",
        body: form,
      });

      if (!response.ok) {
        let detail = "Não foi possível remover o fundo.";
        try {
          const payload = (await response.json()) as { detail?: string };
          if (payload.detail) detail = payload.detail;
        } catch {
          // ignore JSON parse errors
        }
        throw new Error(detail);
      }

      const blob = await response.blob();
      revoke(resultUrl);
      const url = URL.createObjectURL(blob);
      setResultUrl(url);
      setStage("done");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Erro inesperado ao processar a imagem.";
      setError(
        message.includes("Failed to fetch")
          ? "API indisponível. Inicie o backend em http://127.0.0.1:8000."
          : message,
      );
      setStage("error");
    }
  }, [file, resultUrl, revoke]);

  const downloadName = useMemo(() => {
    if (!file) return "sem-fundo.png";
    const stem = file.name.replace(/\.[^.]+$/, "");
    return `${stem}-sem-fundo.png`;
  }, [file]);

  return (
    <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
      <header className="animate-rise mb-10 flex items-end justify-between gap-6">
        <div>
          <p className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold tracking-[0.18em] text-accent uppercase">
            BG Remover
          </p>
          <h1 className="max-w-xl font-[family-name:var(--font-display)] text-4xl leading-[1.05] font-semibold tracking-tight text-foam sm:text-5xl">
            Fundo fora.
            <br />
            PNG pronto.
          </h1>
          <p className="mt-3 max-w-md text-base text-mist">
            Envie uma foto, remova o fundo e baixe em PNG com transparência.
          </p>
        </div>
        <div className="hidden text-right text-xs text-mist/70 sm:block">
          <p>JPEG · PNG · WebP · BMP</p>
          <p className="mt-1">até 15 MB</p>
        </div>
      </header>

      <section className="animate-rise-delay grid flex-1 gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <div
          className={`dropzone flex min-h-[360px] flex-col rounded-2xl border border-dashed border-line bg-panel/70 p-4 sm:p-5 ${
            dragOver ? "is-active" : ""
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          {!previewUrl ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex flex-1 flex-col items-center justify-center rounded-xl px-6 py-10 text-center outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full border border-line bg-panel-2 text-2xl text-accent">
                ↑
              </span>
              <span className="font-[family-name:var(--font-display)] text-xl font-semibold text-foam">
                Arraste a imagem aqui
              </span>
              <span className="mt-2 text-sm text-mist">
                ou clique para escolher no computador
              </span>
            </button>
          ) : (
            <div className="flex flex-1 flex-col gap-4">
              <div className="checker relative flex flex-1 items-center justify-center overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resultUrl ?? previewUrl}
                  alt={resultUrl ? "Resultado sem fundo" : "Pré-visualização"}
                  className="max-h-[420px] w-full object-contain p-4"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-mist">
                <div className="min-w-0">
                  <p className="truncate font-medium text-foam">{file?.name}</p>
                  <p className="mt-0.5">{file ? formatBytes(file.size) : ""}</p>
                </div>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="btn-ghost rounded-lg px-3 py-2 text-sm"
                >
                  Trocar imagem
                </button>
              </div>
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
          />
        </div>

        <aside className="flex flex-col justify-between rounded-2xl border border-line bg-panel/80 p-5 sm:p-6">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foam">
              Processar
            </h2>
            <ol className="mt-5 space-y-3 text-sm text-mist">
              <li className="flex gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[11px] font-bold text-accent">
                  1
                </span>
                Escolha ou arraste a imagem
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[11px] font-bold text-accent">
                  2
                </span>
                Remova o fundo com um clique
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[11px] font-bold text-accent">
                  3
                </span>
                Baixe o PNG com transparência
              </li>
            </ol>

            {stage === "processing" && (
              <p className="mt-6 text-sm text-accent" style={{ animation: "pulse-soft 1.4s ease infinite" }}>
                Removendo o fundo… a primeira vez pode demorar (download do modelo).
              </p>
            )}

            {error && (
              <p className="mt-6 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-[#ffc9c9]">
                {error}
              </p>
            )}

            {stage === "done" && resultUrl && (
              <p className="mt-6 text-sm text-accent">
                Pronto. Pré-visualização com xadrez = transparência.
              </p>
            )}
          </div>

          <div className="mt-8 flex flex-col gap-3">
            <button
              type="button"
              disabled={!file || stage === "processing"}
              onClick={processImage}
              className="btn-primary inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold tracking-wide"
            >
              {stage === "processing" ? (
                <>
                  <span className="spinner" aria-hidden />
                  Processando…
                </>
              ) : (
                "Remover fundo"
              )}
            </button>

            {resultUrl ? (
              <a
                href={resultUrl}
                download={downloadName}
                className="btn-ghost inline-flex h-12 items-center justify-center rounded-xl px-5 text-sm font-semibold"
              >
                Baixar PNG
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="btn-ghost inline-flex h-12 items-center justify-center rounded-xl px-5 text-sm font-semibold opacity-40"
              >
                Baixar PNG
              </button>
            )}

            <button
              type="button"
              onClick={reset}
              className="text-sm text-mist/80 underline-offset-4 hover:text-foam hover:underline"
            >
              Limpar
            </button>
          </div>
        </aside>
      </section>
    </main>
  );
}
