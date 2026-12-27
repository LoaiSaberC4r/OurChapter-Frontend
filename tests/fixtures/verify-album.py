"""Verify the synthetic 25-page album exported by the Release browser fixture."""
import hashlib
from pathlib import Path
import sys
import pymupdf

sources = Path(sys.argv[1]) / "print"
with pymupdf.open(sys.argv[2]) as document:
    assert len(document) == 25
    for index, page in enumerate(document):
        image, = page.get_images()
        expected = sources / f"{(index + 1) % 4:02d}.jpg"
        assert image[8] == "DCTDecode"
        assert hashlib.sha256(document.extract_image(image[0])["image"]).digest() == hashlib.sha256(expected.read_bytes()).digest()
print("All 25 embedded JPEGs match the synthetic source bytes.")
