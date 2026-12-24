FROM python:3.11-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# For the pictures (Pillow): fribidi writes Hebrew and Arabic names in the right
# direction, and DejaVu has the letters that our own font (app/assets/fonts) doesn't.
RUN apt-get update \
    && apt-get install -y --no-install-recommends fonts-dejavu-core libfribidi0 \
    && rm -rf /var/lib/apt/lists/*

# psycopg[binary] bundles libpq, so no system build deps are needed.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && python -c "from PIL import features; assert features.check('raqm'), 'no RTL text support'"

COPY . .

# Strip any CRLF a Windows checkout may have introduced, so the entrypoint runs.
RUN sed -i 's/\r$//' entrypoint.sh

EXPOSE 8000

# Apply migrations, then start the API (see entrypoint.sh).
CMD ["sh", "entrypoint.sh"]
