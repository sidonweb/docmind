// ─────────────────────────────────────────────
// Eval test cases
//
// Fill these in based on your actual document.
// Each case needs:
//   question        — what a user would ask
//   expectedKeyword — a word/phrase that MUST
//                     appear in a relevant chunk
//
// The eval runner checks if any of the top-3
// retrieved chunks contains the expected keyword.
//
// Example: if your document is a Node.js guide,
// your cases might look like the ones below.
// Replace them with cases from YOUR document.
// ─────────────────────────────────────────────

export interface EvalCase {
  question:        string
  expectedKeyword: string
}

export const EVAL_CASES: EvalCase[] = [
  {
    question:        'What is the main topic of this document?',
    expectedKeyword: 'introduction',   // replace with a word from your doc
  },
  {
    question:        'What are the key concepts explained?',
    expectedKeyword: 'concept',
  },
  {
    question:        'What does the document recommend?',
    expectedKeyword: 'recommend',
  },
  {
    question:        'How does the author conclude?',
    expectedKeyword: 'conclusion',
  },
  {
    question:        'What examples are given?',
    expectedKeyword: 'example',
  },
]

// ─────────────────────────────────────────────
// Instructions:
//
// 1. Ingest your document via POST /ingest
// 2. Open the document and read a few sections
// 3. Write 5-10 questions a real user would ask
// 4. For each question, pick a keyword that MUST
//    appear in any chunk that's a correct answer
// 5. Run: npx ts-node src/eval/run.ts <documentId>
// ─────────────────────────────────────────────