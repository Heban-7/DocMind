"""Load every model DocMind reads pages with, so that the image contains them.

Run while the image is built: once with the network (downloads to HF_HOME),
and once more with HF_HUB_OFFLINE=1, which fails if anything is missing.
Kept free of imports from src, so that a code change does not download again.
"""

from docling.backend.pypdfium2_backend import PyPdfiumDocumentBackend
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions, TableFormerMode, TesseractCliOcrOptions
from docling.document_converter import DocumentConverter, PdfFormatOption

for mode in (TableFormerMode.FAST, TableFormerMode.ACCURATE):
    options = PdfPipelineOptions()
    options.do_ocr = True
    options.ocr_options = TesseractCliOcrOptions(lang=["amh", "eng"], force_full_page_ocr=True)
    options.do_table_structure = True
    options.table_structure_options.mode = mode
    converter = DocumentConverter(
        format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options, backend=PyPdfiumDocumentBackend)}
    )
    converter.initialize_pipeline(InputFormat.PDF)
    print(f"models ready: layout, tables ({mode.value}), tesseract amh+eng")
