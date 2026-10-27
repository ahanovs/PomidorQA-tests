#!/usr/bin/env node

// Очистка артефактов Allure: allure-results дописывается между прогонами, а отчёт
// должен строиться только из свежих результатов — его и чистит `npm test` и `gate`
// перед тестами. Флаг `--report` заодно сносит сгенерированный allure-report.
//
// Использование: node scripts/clean-allure.mjs [--report]

import { rmSync } from "node:fs";

const dirs = ["allure-results"];
if (process.argv.includes("--report")) {
  dirs.push("allure-report");
}

for (const dir of dirs) {
  rmSync(dir, { recursive: true, force: true });
}
