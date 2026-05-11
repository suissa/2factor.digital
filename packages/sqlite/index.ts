import { Database as BunDatabase } from "bun:sqlite";

/**
 * Branded Type for Database Path
 */
export type DatabasePath = string & { readonly __brand: "DatabasePath" };

export class Database {
  private internalDb: BunDatabase;

  constructor(path: string | DatabasePath) {
    this.internalDb = new BunDatabase(path as string);
  }

  prepare(sql: string) {
    const statement = this.internalDb.prepare(sql);
    return {
      run: (...args: any[]) => {
        return statement.run(...args);
      },
      get: (...args: any[]) => {
        return statement.get(...args);
      },
      all: (...args: any[]) => {
        return statement.all(...args);
      },
    };
  }

  close() {
    this.internalDb.close();
  }
}

export default Database;
