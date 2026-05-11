# @purecore/sqlite

Local SQLite implementation using `bun:sqlite` to ensure "Antifragilidade" and remove external native dependencies.

## How it works

This package wraps the native `bun:sqlite` module to provide a compatible interface with `better-sqlite3`, making refactoring easier while gaining the performance and reliability of Bun's native implementation.

## How to use

```ts
import Database from '@purecore/sqlite';

const db = new Database('data.sqlite');
db.prepare('CREATE TABLE IF NOT EXISTS test (id INTEGER PRIMARY KEY)').run();
```

## How to test

```bash
bun test packages/sqlite/test.ts
```
