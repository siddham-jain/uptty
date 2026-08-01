FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY pytest.ini ./
COPY app ./app
COPY tests ./tests

RUN useradd --create-home --uid 1000 app && chown -R app /app
USER app

EXPOSE 8000

# a single worker on purpose: the check scheduler lives in-process,
# so extra workers would duplicate every scheduled check
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
