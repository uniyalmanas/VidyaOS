import { DocumentChunk, ExamDocument } from '../types';

export function chunkText(text: string, maxChars = 1800, overlap = 200): string[] {
  const clean = (text || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = '';
  for (const para of paragraphs) {
    const candidate = current ? current + '\n\n' + para : para;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) chunks.push(current);
    if (para.length <= maxChars) {
      current = para;
    } else {
      // hard split long paragraph
      let i = 0;
      while (i < para.length) {
        const end = Math.min(para.length, i + maxChars);
        chunks.push(para.slice(i, end).trim());
        if (end >= para.length) break;
        i = Math.max(0, end - overlap);
      }
      current = '';
    }
  }
  if (current) chunks.push(current);
  // add light overlap between chunks
  if (overlap > 0 && chunks.length > 1) {
    return chunks.map((c, idx) => {
      if (idx === 0) return c;
      const prev = chunks[idx - 1];
      const tail = prev.slice(Math.max(0, prev.length - overlap));
      return (tail + '\n' + c).slice(0, maxChars + overlap);
    });
  }
  return chunks;
}

export function buildDocumentChunks(doc: ExamDocument, text: string): DocumentChunk[] {
  const parts = chunkText(text);
  const now = new Date().toISOString();
  return parts.map((part, index) => ({
    id: `${doc.id}_ch_${String(index + 1).padStart(4, '0')}`,
    orgId: doc.orgId,
    documentId: doc.id,
    folderId: doc.folderId,
    subject: doc.subject,
    sourceRef: `${doc.title} (chunk ${index + 1})`,
    text: part,
    createdAt: now,
  }));
}

function scoreChunk(chunk: DocumentChunk, query: string): number {
  const q = query.toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length >= 3);
  if (q.length === 0) return 1;
  const hay = (chunk.text + ' ' + (chunk.chapter || '') + ' ' + (chunk.topic || '') + ' ' + chunk.sourceRef).toLowerCase();
  let score = 0;
  for (const term of q) {
    const hits = hay.split(term).length - 1;
    if (hits > 0) score += 1 + Math.min(hits, 5) * 0.2;
  }
  return score;
}

export function selectRelevantChunks(chunks: DocumentChunk[], opts: { selectedDocIds: string[]; query: string; limit?: number }): DocumentChunk[] {
  const limit = opts.limit ?? 8;
  const pool = chunks.filter(c => opts.selectedDocIds.includes(c.documentId));
  const scored = pool.map(c => ({ c, score: scoreChunk(c, opts.query) }));
  scored.sort((a,b) => b.score - a.score || a.c.id.localeCompare(b.c.id));
  const picked = scored.filter(x => x.score > 0).slice(0, limit).map(x => x.c);
  // If query had no matches (or empty), return first chunks from selected docs
  if (picked.length === 0) return pool.slice(0, limit);
  return picked;
}

export function buildSourceContext(chunks: DocumentChunk[], maxChars = 12000): string {
  let out = '';
  for (const c of chunks) {
    const block = `[SOURCE: ${c.sourceRef} | docId=${c.documentId}]\n${c.text}\n\n`;
    if ((out + block).length > maxChars) break;
    out += block;
  }
  return out.trim();
}
