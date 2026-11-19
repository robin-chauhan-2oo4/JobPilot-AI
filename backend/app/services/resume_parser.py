
from io import BytesIO

from pypdf import PdfReader
from docx import Document


def extract_text_from_pdf(file_content: bytes) -> str:
    pdf = PdfReader(BytesIO(file_content))

    extracted_text = ""

    for page in pdf.pages:
        extracted_text += page.extract_text() or ""

    return extracted_text


def extract_text_from_docx(file_content: bytes) -> str:
    document = Document(BytesIO(file_content))

    extracted_text = ""

    for paragraph in document.paragraphs:
        extracted_text += paragraph.text + "\n"

    return extracted_text


def extract_resume_text(filename: str, file_content: bytes) -> str:

    extension = filename.lower().split(".")[-1]

    if extension == "pdf":
        return extract_text_from_pdf(file_content)

    elif extension == "docx":
        return extract_text_from_docx(file_content)

    else:
        raise ValueError("Unsupported file format")
