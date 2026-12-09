# Образ-машина запуска PomidorQA-тестов: Node + зависимости + браузеры.
# Базовый образ Microsoft несёт браузеры Playwright ровно под версию
# @playwright/test из lock-файла — при её смене обновить тег образа.
FROM mcr.microsoft.com/playwright:v1.62.1-noble

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
