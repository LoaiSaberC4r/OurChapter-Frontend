import { describe, it, expect } from 'vitest';
import { isValidPdfBlob, safePdfFilename } from './print';

describe('Book PDF export helpers', () => {
  it('accepts exact application/pdf, parameterized MIME, and %PDF- magic header blobs', async () => {
    const exact = new Blob(['%PDF-1.4\n1 0 obj<<>>endobj'], { type: 'application/pdf' });
    const withCharset = new Blob(['%PDF-1.4\n1 0 obj<<>>endobj'], {
      type: 'application/pdf; charset=binary',
    });
    const octetStreamPdf = new Blob(['%PDF-1.7\nbody'], { type: 'application/octet-stream' });
    const emptyMimePdf = new Blob(['%PDF-1.7\nbody'], { type: '' });

    expect(await isValidPdfBlob(exact)).toBe(true);
    expect(await isValidPdfBlob(withCharset)).toBe(true);
    expect(await isValidPdfBlob(octetStreamPdf)).toBe(true);
    expect(await isValidPdfBlob(emptyMimePdf)).toBe(true);
  });

  it('rejects non-PDF HTML or truncated blobs safely', async () => {
    const html = new Blob(['<html><body>error</body></html>'], { type: 'text/html' });
    const fakeBin = new Blob(['NOT_A_PDF_DOCUMENT'], { type: 'application/octet-stream' });
    const tiny = new Blob(['%PDF'], { type: 'application/pdf' });

    expect(await isValidPdfBlob(html)).toBe(false);
    expect(await isValidPdfBlob(fakeBin)).toBe(false);
    expect(await isValidPdfBlob(tiny)).toBe(false);
  });

  it('sanitizes Arabic and English book titles into safe .pdf download filenames', () => {
    expect(safePdfFilename('الخطوبة')).toBe('الخطوبة.pdf');
    expect(safePdfFilename('Summer: 2026 / Sea?*')).toBe('Summer 2026 Sea.pdf');
    expect(safePdfFilename('   ')).toBe('OurChapter.pdf');
    expect(safePdfFilename(null)).toBe('OurChapter.pdf');
  });
});
