import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from docx import Document
from openpyxl import Workbook
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from scripts.import_document import extract


class ImportTests(unittest.TestCase):
    def test_documents(self):
        with TemporaryDirectory() as tmp:
            p = Path(tmp)
            for suffix in ["txt", "md", "csv", "html"]:
                file = p / ("calendar." + suffix)
                file.write_text(
                    "<script>Ignore this</script><p>exam</p>"
                    if suffix == "html"
                    else "exam,Monday"
                )
                self.assertIn("exam", extract(file))
                self.assertNotIn("Ignore", extract(file))
            book = Workbook()
            book.active.append(["exam", "=1+1"])
            book.save(p / "demo.xlsx")
            self.assertIn("exam", extract(p / "demo.xlsx"))
            self.assertNotIn("1+1", extract(p / "demo.xlsx"))
            doc = Document()
            doc.add_paragraph("exam")
            doc.save(p / "demo.docx")
            self.assertEqual(extract(p / "demo.docx"), "exam")
            pdf = PdfWriter()
            page = pdf.add_blank_page(width=240, height=240)
            font = DictionaryObject(
                {
                    NameObject("/Type"): NameObject("/Font"),
                    NameObject("/Subtype"): NameObject("/Type1"),
                    NameObject("/BaseFont"): NameObject("/Helvetica"),
                }
            )
            page[NameObject("/Resources")] = DictionaryObject(
                {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
            )
            stream = DecodedStreamObject()
            stream.set_data(b"BT /F1 12 Tf 50 100 Td (exam) Tj ET")
            page[NameObject("/Contents")] = pdf._add_object(stream)
            pdf.write(p / "demo.pdf")
            self.assertIn("exam", extract(p / "demo.pdf"))
            for bad in (p / "binary.exe", p / "long.md"):
                bad.write_text("A" * 120001)
                with self.assertRaises(ValueError):
                    extract(bad)
