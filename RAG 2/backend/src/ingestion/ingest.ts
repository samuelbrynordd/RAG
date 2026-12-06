import { Document } from "@langchain/core/documents";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { pool } from "../db";
import { embedDocuments } from "../llm";

const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 1000, chunkOverlap: 150 });

export async function ingestFile(documentId: number, userId: number, file: Express.Multer.File) {
  try {
    // 1. parse (keep page numbers for citations)
    let pages: Document[];
    if (file.mimetype === "application/pdf") {
      pages = await new PDFLoader(new Blob([new Uint8Array(file.buffer)])).load();
    } else {
      pages = [new Document({ pageContent: file.buffer.toString("utf-8"), metadata: { loc: { pageNumber: 1 } } })];
    }

    // 2. chunk
    const chunks = await splitter.splitDocuments(pages);

    // 3. embed in batches + store
    const BATCH = 64;
    for (let i = 0; i < chunks.length; i += BATCH) {
      const batch = chunks.slice(i, i + BATCH);
      const vectors = await embedDocuments(batch.map((c) => c.pageContent));
      for (let j = 0; j < batch.length; j++) {
        await pool.query(
          "INSERT INTO chunks(document_id, user_id, content, page, embedding) VALUES($1, $2, $3, $4, $5::vector)",
          [documentId, userId, batch[j].pageContent, batch[j].metadata?.loc?.pageNumber ?? null, `[${vectors[j].join(",")}]`]
        );
      }
    }

    await pool.query("UPDATE documents SET status = 'ready' WHERE id = $1", [documentId]);
  } catch (err) {
    console.error("Ingestion failed:", err);
    await pool.query("UPDATE documents SET status = 'failed' WHERE id = $1", [documentId]);
  }
}
