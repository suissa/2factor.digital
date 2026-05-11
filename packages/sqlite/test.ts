import { expect, test, describe, beforeAll, afterAll } from "bun:test";
import Database from "./index";
import { unlinkSync, existsSync } from "fs";

const TEST_DB = "test.sqlite";

describe("SQLite Wrapper", () => {
  let db: Database;

  beforeAll(() => {
    if (existsSync(TEST_DB)) unlinkSync(TEST_DB);
    db = new Database(TEST_DB);
  });

  afterAll(() => {
    db.close();
    if (existsSync(TEST_DB)) unlinkSync(TEST_DB);
  });

  test("should create a table and insert data", () => {
    db.prepare("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)").run();
    db.prepare("INSERT INTO users (name) VALUES (?)").run("Alice");
    
    const user = db.prepare("SELECT * FROM users WHERE name = ?").get("Alice") as { id: number; name: string };
    expect(user).toBeDefined();
    expect(user.name).toBe("Alice");
  });

  test("should handle multiple insertions and retrieval", () => {
    db.prepare("INSERT INTO users (name) VALUES (?)").run("Bob");
    db.prepare("INSERT INTO users (name) VALUES (?)").run("Charlie");

    const users = db.prepare("SELECT * FROM users ORDER BY name").all() as any[];
    expect(users).toHaveLength(3);
    expect(users[0].name).toBe("Alice");
    expect(users[1].name).toBe("Bob");
    expect(users[2].name).toBe("Charlie");
  });
});
