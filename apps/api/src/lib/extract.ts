import path from 'node:path';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import type { JDSourceType } from '@rivaro/shared';
import { ApiError } from './errors.js';

export interface UploadedFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

export interface ExtractResult {
  text: string;
  sourceType: JDSourceType;
}

const MIN_USABLE_CHARS = 30;

/** Normalises extracted text: strips NULs, collapses excessive blank lines. */
function cleanText(raw: string): string {
  return raw
    .replaceAll('\u0000', '')
    .replaceAll('\r\n', '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Detects the document kind (by MIME type, falling back to extension) and
 * extracts plain text. PDFs via pdf-parse, DOCX via mammoth, everything
 * text-like read as UTF-8. Unsupported types and unreadable files raise a
 * 400 with an actionable message.
 */
export async function extractText(file: UploadedFile): Promise<ExtractResult> {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype;

  let sourceType: JDSourceType;
  if (mime === 'application/pdf' || ext === '.pdf') {
    sourceType = 'PDF';
  } else if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === '.docx'
  ) {
    sourceType = 'DOCX';
  } else if (mime.startsWith('text/') || ext === '.txt' || ext === '.md') {
    sourceType = 'TEXT';
  } else {
    throw ApiError.badRequest(
      'Unsupported file type. Upload a PDF, DOCX, or plain-text file.',
    );
  }

  let text: string;
  try {
    if (sourceType === 'PDF') {
      const parsed = await pdfParse(file.buffer);
      text = parsed.text;
    } else if (sourceType === 'DOCX') {
      const parsed = await mammoth.extractRawText({ buffer: file.buffer });
      text = parsed.value;
    } else {
      text = file.buffer.toString('utf8');
    }
  } catch {
    throw ApiError.badRequest(
      'We could not read that file. It may be corrupted, password-protected, or a scanned image. Try pasting the text instead.',
    );
  }

  text = cleanText(text);
  if (text.length < MIN_USABLE_CHARS) {
    throw ApiError.badRequest(
      'We could not find readable text in that file. If it is a scanned PDF, paste the text instead.',
    );
  }

  return { text, sourceType };
}
