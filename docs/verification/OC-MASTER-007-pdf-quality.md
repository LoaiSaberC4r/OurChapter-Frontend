# Print fidelity · Phase 04.1

**All 25 album pages matched at 144 DPI without masking.** On each revision all 25 DCT images extracted from the PDF matched the corresponding original JPEG bytes. No thumbnail substitution, resizing or recompression was detected.

| Synthetic case | Pages | Embedded pixels | Placed PPI | Before bytes | After bytes | Change | Max RGB error / worst page MAE |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| A4 portrait, HQ album | 25 | 3000 × 2000 and 4608 × 3456 | 403.4–619.6 | 124,519,975 | 124,519,975 | 0 (0%) | 0 / 0 |
| A4 portrait, standard selected page | 1 | 64 × 64 | 22.1–22.2 | 42,944 | 42,944 | 0 (0%) | 0 / 0 |
| Square, HQ selected page | 1 | 64 × 64 | 22.2 | 42,931 | 42,931 | 0 (0%) | 0 / 0 |
| A5 landscape, dynamic QR | 1 | 16 × 16 and 392 × 392 | 6.9–259.5 | 33,932 | 33,706 | −226 (−0.67%) | 0 / 0 outside QR |

Page dimensions, extracted words and positions, image transforms and link annotations matched. All referenced fonts had embedded programs. Both A5 symbols decoded to their own expected authorized target at 240 DPI. The size variation accompanied the changed QR content. The external story link and mixed-script text survived. The selected pages passed the color, transparent frame, stacking, rotation, clipping and private-note exclusion checks. Visual review of the album also confirmed the centered 4:3 image and surrounding margins. The high-entropy JPEGs are synthetic noise, so the source-byte comparison provides stronger evidence of detail retention than their appearance alone.

## Method

Run the same synthetic designs against the two revisions in [the measurement report](OC-MASTER-007-resources.md). Set `OC_BROWSER` to the same Chromium executable and `OC_REPORT_DIR` to a fresh private directory per revision. Run the backend cases `StaticCanvasPrint` and `PrivateLibraryWorkflow` with the real SQL fixture. Compare full exports from the browser workload separately.

```powershell
# From the backend checkout. Set OC_REPORT_DIR in each case before inspection.
python scripts/inspect-print.py
foreach ($name in 'A4.sample','square.sample','print.sample') {
  python scripts/compare-print.py (Join-Path $before $name) (Join-Path $after $name)
}
python scripts/compare-print.py (Join-Path $oldRun album.pdf) (Join-Path $newRun album.pdf)
```

The comparator opens the PDFs as documents, checks every page rectangle, positioned words, image dimensions, transforms and color spaces, embedded font programs and link locations and destinations. It rasterizes each page at 144 DPI in RGB. The acceptance threshold is zero maximum channel difference. Only the exact QR image rectangle on the A5 fixture is masked. Independent databases issue different opaque QR targets. The inspector decodes each symbol and checks its own resolved fixture target. The photographed album has no mask. The frontend fixture `python tests/fixtures/verify-album.py <synthetic> <album.pdf>` checks the actual embedded JPEGs against source bytes in page order.

The selected-page cases deliberately include low-resolution assets. The renderer retains its existing 300 PPI placement warning, object containment, original resolution and HEIC print-derivative choice. Visual inspection of the synthetic A4 rendering covered rotated mixed Arabic and English text, artwork, background, date, clipping and frame edges. These are digital checks. A physical proof, loaded host fonts, specific printers and real-world scanning remain outside this evidence.
