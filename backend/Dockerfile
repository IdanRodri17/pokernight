# --- Install the packages. This image has compilers, for the packages that don't
# come ready-made for ARM servers.
FROM python:3.11 AS build
RUN python -m venv --without-pip /venv
COPY requirements.txt .
RUN pip --python /venv/bin/python install --no-cache-dir -r requirements.txt

# --- Run the API.
FROM python:3.11-slim

# For the pictures (Pillow): fribidi writes Hebrew and Arabic names in the right
# direction, and DejaVu has the letters that our own font (app/assets/fonts) doesn't.
RUN apt-get update \
    && apt-get install -y --no-install-recommends fonts-dejavu-core libfribidi0 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /venv /venv
ENV PATH=/venv/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1
RUN python -c "from PIL import features; assert features.check('raqm'), 'no RTL text support'"

WORKDIR /app
COPY . .
# Strip any CRLF a Windows checkout may have introduced, so the entrypoint runs.
# The API writes nowhere but the media folder.
RUN sed -i 's/\r$//' entrypoint.sh && install -d -o 10001 -g 10001 media

# A number, not a name: Kubernetes can then check it isn't root (runAsNonRoot).
USER 10001:10001
EXPOSE 8000

# No argument: migrate, then serve. "migrate" or "serve" does only that.
ENTRYPOINT ["sh", "/app/entrypoint.sh"]
