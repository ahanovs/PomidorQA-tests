#!/usr/bin/env node

// Генерация Allure-отчёта с ретраями. Нужна из-за гонки на Windows: real-time
// сканирование антивируса держит свежезаписанные файлы открытыми несколько секунд,
// а Allure 3 переименовывает собранные файлы из стейджинга awesome/ сразу после
// записи — rename падает с EPERM ("operation not permitted"). На Linux и в CI
// такого сканера нет, там проблема не воспроизводится. Пауза между попытками
// даёт антивирусу успеть закончить сканирование.
//
// Использование: node scripts/generate-allure.mjs [аргументы для allure generate]

import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

const ATTEMPTS = 6;
const PAUSE_MS = 4000;

const extraArgs = process.argv.slice(2);

for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
  rmSync("allure-report", { recursive: true, force: true });

  const result = spawnSync(
    "npx",
    ["allure", "generate", "allure-results", "--output", "allure-report", ...extraArgs],
    { stdio: "inherit", shell: true },
  );

  if (result.status === 0) {
    process.exit(0);
  }

  if (attempt < ATTEMPTS) {
    console.log(
      `\nallure generate: попытка ${attempt} из ${ATTEMPTS} упала (гонка rename с антивирусом), повтор через ${PAUSE_MS / 1000} с...`,
    );
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  }
}

console.error(`allure generate не удался за ${ATTEMPTS} попыток`);
process.exit(1);
