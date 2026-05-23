import { createHash } from "crypto";

export class MediaModule {
  public memory_limit: number;
  public is_media: boolean;
  public event_history: string[] = [];

  constructor(is_media: boolean) {
    this.is_media = is_media;
    this.memory_limit = is_media ? 10 * 1024 * 1024 : 1024 * 1024; // 10MB if media, 1MB otherwise
  }

  processStream(chunks: string[]): string {
    let hash_chain = "0000000000000000000000000000000000000000000000000000000000000000";
    
    for (const chunk of chunks) {
      const hasher = createHash("sha256");
      hasher.update(hash_chain);
      hasher.update(chunk);
      hash_chain = hasher.digest("hex");
      
      // Store redacted payload only
      this.event_history.push("[REDACTED]");
    }
    
    return hash_chain;
  }
}
