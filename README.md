# BG Remover

Plataforma para remover o fundo de imagens e exportar em **PNG com transparência**.

Stack: **Next.js** (frontend) + **FastAPI** + **rembg** (backend).

## Estrutura

```
bg-remover/
├── backend/     # FastAPI + rembg
└── frontend/    # Next.js UI
```

## Pré-requisitos

- Node.js 20+
- Python 3.10+ (testado com 3.14)
- ~200 MB livres na primeira execução (download do modelo de IA)

## Backend

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Endpoints:

- `GET /health` — status
- `POST /api/remove-bg` — multipart field `file` → PNG

A primeira chamada baixa o modelo `isnet-general-use` (pode demorar).

## Frontend

```powershell
cd frontend
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

API padrão: `http://127.0.0.1:8000`  
Para mudar: crie `frontend/.env.local` com:

```
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

## Uso

1. Arraste ou escolha uma imagem (JPEG, PNG, WebP, BMP — até 15 MB)
2. Clique em **Remover fundo**
3. Baixe o PNG com transparência
