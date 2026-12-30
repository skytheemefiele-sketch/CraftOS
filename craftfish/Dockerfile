FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    CRAFTFISH_MCP_TRANSPORT=http \
    CRAFTFISH_MCP_HOST=0.0.0.0 \
    CRAFTFISH_MCP_PORT=8000 \
    CRAFTFISH_HEADLESS=true \
    CRAFTFISH_HOME=/tmp/craftfish \
    CRAFTFISH_PROFILES_DIR=/tmp/craftfish/profiles \
    CRAFTFISH_STATE_DB=/tmp/craftfish/state/craftfish.sqlite3

RUN apt-get update \
    && apt-get install -y --no-install-recommends libatomic1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY pyproject.toml README.md ./
COPY craftfish ./craftfish
RUN pip install --no-cache-dir . \
    && patchright install --with-deps chromium

EXPOSE 8000
CMD ["python", "-m", "craftfish.server"]
