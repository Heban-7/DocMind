# syntax=docker/dockerfile:1
#
# The DocMind server: the API and the worker that reads the reports (one
# image, two commands; see deploy/compose.yml). It runs on x86 and ARM, on the
# CPU only. The models that read tables and scans are part of the image, so a
# new server needs no downloads from Hugging Face, and cannot fail on them.
#
#   docker build -t docmind .

FROM python:3.13-slim-trixie AS build
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /usr/local/bin/uv
ENV UV_PYTHON_DOWNLOADS=never UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1 UV_PROJECT_ENVIRONMENT=/opt/venv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project --no-cache


FROM python:3.13-slim-trixie
# tesseract: scanned pages, in English and Amharic; libgl1 and libglib: OpenCV
RUN apt-get update \
 && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng tesseract-ocr-amh libgl1 libglib2.0-0t64 \
 && rm -rf /var/lib/apt/lists/*
RUN useradd --uid 10001 --create-home docmind \
 && install -d -o docmind /data /data/storage /opt/models
COPY --from=build /opt/venv /opt/venv
ENV PATH=/opt/venv/bin:$PATH \
    PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    HF_HOME=/opt/models \
    DOCMIND_STORAGE_DIR=/data/storage DOCMIND_REFINERY_DIR=/data \
    DOCMIND_DEVICE=cpu DOCMIND_EMBEDDED_WORKER=0
USER docmind
WORKDIR /app
COPY deploy/bake_models.py /tmp/bake_models.py
RUN python /tmp/bake_models.py
ENV HF_HUB_OFFLINE=1
# the same again without the network: fails the build when a model is missing
RUN python /tmp/bake_models.py

COPY LICENSE ./
COPY rubric ./rubric
COPY src ./src
EXPOSE 8000
CMD ["uvicorn", "src.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
