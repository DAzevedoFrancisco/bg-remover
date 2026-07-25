from __future__ import annotations

import io
import threading
from typing import Annotated

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from PIL import Image
from rembg import new_session, remove

ALLOWED_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/bmp",
}
MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB
MODEL_NAME = "isnet-general-use"

app = FastAPI(
    title="BG Remover",
    description="Remove o fundo de imagens e devolve PNG com transparência.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_session = None
_session_lock = threading.Lock()


def get_session():
    global _session
    if _session is None:
        with _session_lock:
            if _session is None:
                _session = new_session(MODEL_NAME)
    return _session


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": MODEL_NAME,
        "model_loaded": _session is not None,
    }


@app.post("/api/remove-bg")
async def remove_background(
    file: Annotated[UploadFile, File(description="Imagem de entrada")],
):
    if file.content_type and file.content_type.lower() not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Formato não suportado. Use JPEG, PNG, WebP ou BMP.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Arquivo vazio.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=400,
            detail="Arquivo muito grande. Máximo: 15 MB.",
        )

    try:
        input_image = Image.open(io.BytesIO(data)).convert("RGBA")
        output_image = remove(input_image, session=get_session())
    except Exception as exc:  # noqa: BLE001 — devolve erro amigável ao cliente
        raise HTTPException(
            status_code=500,
            detail=f"Falha ao processar a imagem: {exc}",
        ) from exc

    buffer = io.BytesIO()
    output_image.save(buffer, format="PNG")
    buffer.seek(0)

    original_stem = (file.filename or "imagem").rsplit(".", 1)[0]
    filename = f"{original_stem}-sem-fundo.png"

    return Response(
        content=buffer.getvalue(),
        media_type="image/png",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )
