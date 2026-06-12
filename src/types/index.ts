// Types about the project can be defined here

export interface TextChunk {
  content:    string
  pageNumber: number | null   // pdf-parse doesn't give per-sentence page nums, so this may be null
  chunkIndex: number          // the index of this chunk within the document (0-based)
}

export interface IngestResult {
  documentId:  string
  filename:    string
  totalChunks: number
}