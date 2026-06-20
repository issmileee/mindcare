# 🧠 MindCare RAG — Local AI untuk Klinik Kesehatan Mental

Prototype sistem AI lokal berbasis RAG (Retrieval-Augmented Generation) untuk klinik kesehatan mental. Semua data berjalan **100% lokal** di laptop kamu — tidak ada data yang keluar ke server eksternal.

---

## 🖥️ Spesifikasi Sistem Kamu
- **GPU:** NVIDIA RTX 5070 Laptop (8GB VRAM) → CUDA backend
- **CPU:** AMD Ryzen AI 9 HX 370
- **OS:** Windows + WSL2

---

## 📁 Struktur Proyek

```
mindcare-rag/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entrypoint
│   │   ├── core/
│   │   │   ├── config.py        # Konfigurasi (.env)
│   │   │   └── database.py      # SQLite models & session DB
│   │   ├── api/
│   │   │   ├── chat.py          # SSE streaming chat endpoint
│   │   │   ├── documents.py     # Upload & manajemen dokumen
│   │   │   ├── audio.py         # Transkripsi Whisper
│   │   │   ├── sessions.py      # Riwayat percakapan
│   │   │   └── admin.py         # Dashboard stats & system info
│   │   └── services/
│   │       ├── rag_service.py   # ChromaDB + embedding + retrieval
│   │       ├── llm_service.py   # Ollama streaming integration
│   │       └── audio_service.py # Whisper local transcription
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── stores/appStore.js   # Zustand global state
    │   ├── pages/
    │   │   ├── ChatPage.jsx     # UI chat dengan RAG + audio
    │   │   ├── DocumentsPage.jsx # Upload knowledge base
    │   │   └── AdminPage.jsx    # Dashboard admin & system info
    │   └── components/
    │       ├── layout/Sidebar.jsx
    │       └── chat/AudioRecorder.jsx
    └── package.json
```

---

## 🚀 Setup & Instalasi

### 1. Install Ollama (Windows)
```powershell
# Download dari https://ollama.com/download
# Setelah install, buka terminal dan pull model:
ollama pull gemma3:12b       # ~8GB — prioritas utama
ollama pull qwen2.5:7b       # ~5GB — alternatif lebih ringan
```

> ⚠️ Dengan VRAM 8GB, kamu bisa run **satu model** di GPU sekaligus.
> - `gemma3:12b` → cocok untuk reasoning kompleks
> - `qwen2.5:7b` → lebih cepat, hemat VRAM

### 2. Setup Backend (WSL2)
```bash
# Masuk ke folder backend
cd mindcare-rag/backend

# Buat virtual environment
python3 -m venv venv
source venv/bin/activate

# Install PyTorch dengan CUDA support dulu (penting!)
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu121

# Install semua dependencies
pip install -r requirements.txt

# Buat file .env (opsional, untuk override config)
cat > .env << EOF
OLLAMA_BASE_URL=http://localhost:11434
WHISPER_MODEL=base
EOF

# Jalankan server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Setup Frontend
```bash
# Di folder frontend
cd mindcare-rag/frontend

npm install
npm run dev

# Buka browser: http://localhost:5173
```

### 4. Akses dari Windows
Karena backend berjalan di WSL2 dan Ollama di Windows:
```bash
# Pastikan Ollama berjalan di Windows (bukan WSL2)
# Backend WSL2 bisa akses Ollama via host.docker.internal atau IP Windows

# Di .env backend, cek IP Windows:
cat /etc/resolv.conf | grep nameserver
# Ganti OLLAMA_BASE_URL dengan IP tersebut jika perlu
```

---

## 🎯 Fitur Lengkap

| Fitur | Teknologi | Status |
|-------|-----------|--------|
| Chat AI dengan streaming | Ollama + SSE | ✅ |
| RAG dari dokumen | ChromaDB + sentence-transformers | ✅ |
| Pilih model (gemma3/qwen) | Ollama multi-model | ✅ |
| Upload PDF/DOCX/TXT | PyMuPDF + python-docx | ✅ |
| Riwayat percakapan | SQLite + aiosqlite | ✅ |
| Rekam audio konsultasi | Web MediaRecorder API | ✅ |
| Transkripsi audio | OpenAI Whisper (lokal) | ✅ |
| Dashboard admin | FastAPI + React | ✅ |
| Monitoring GPU/RAM | PyTorch + psutil | ✅ |

---

## 📚 Dokumen yang Direkomendasikan untuk Knowledge Base

Upload dokumen-dokumen ini untuk hasil RAG terbaik:
- **DSM-5** atau **DSM-5-TR** (manual diagnostik)
- **Panduan terapi CBT, DBT, ACT**
- **Paper penelitian** tentang gangguan spesifik
- **SOP klinik** internal
- **Panduan assessment** psikologis

Format yang didukung: PDF, DOCX, TXT

---

## ⚙️ Konfigurasi Penting (`backend/.env`)

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_DEFAULT_MODEL=gemma3:12b
WHISPER_MODEL=base          # tiny | base | small | medium
RAG_CHUNK_SIZE=512          # Ukuran potongan teks
RAG_TOP_K=5                 # Jumlah chunk yang diambil per query
MAX_FILE_SIZE_MB=50
```

---

## 🔧 Tips Optimasi RTX 5070

```bash
# Cek apakah CUDA terdeteksi di WSL2
python3 -c "import torch; print(torch.cuda.is_available())"

# Untuk Whisper, model 'base' sudah cukup akurat untuk Bahasa Indonesia
# Jika VRAM masih tersisa setelah Ollama, bisa naik ke 'small'

# Monitor GPU usage
nvidia-smi -l 1  # di Windows terminal
```

---

## 🛡️ Privasi & Keamanan

- ✅ Semua data tersimpan **lokal** (SQLite + ChromaDB di disk)
- ✅ Transkripsi audio via **Whisper lokal** (tidak ke cloud)
- ✅ LLM berjalan di **Ollama lokal** (tidak ke API eksternal)
- ⚠️ Belum ada autentikasi user — tambahkan sebelum production
- ⚠️ Untuk production: tambahkan HTTPS, auth, dan enkripsi database
