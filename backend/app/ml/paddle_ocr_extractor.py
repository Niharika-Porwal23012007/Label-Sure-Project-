import io
import re
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class OcrLine:
    text: str
    confidence: float
    bbox_norm: list[int]  # [ymin, xmin, ymax, xmax] normalized 0..1000


class PaddleOcrPackageExtractor:
    """
    Multilingual PaddleOCR pipeline (English + Hindi Devanagari) that extracts
    text lines with normalized bounding boxes and maps them to LMPC 2011
    mandatory declaration fields.
    """

    def __init__(self, use_gpu: bool = False) -> None:
        self.use_gpu = use_gpu
        self._ocr_en: Any = None
        self._ocr_hi: Any = None
        self._initialized = False

    def _ensure_models(self) -> None:
        if self._initialized:
            return
        self._initialized = True
        from paddleocr import PaddleOCR  # type: ignore

        self._ocr_en = PaddleOCR(use_angle_cls=True, lang="en", use_gpu=self.use_gpu, show_log=False)
        self._ocr_hi = PaddleOCR(use_angle_cls=True, lang="hi", use_gpu=self.use_gpu, show_log=False)

    def extract_image(self, image_bytes: bytes) -> tuple[str, list[OcrLine], float, list[str]]:
        import numpy as np  # type: ignore
        from PIL import Image  # type: ignore

        self._ensure_models()
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        width, height = pil_img.size
        np_img = np.asarray(pil_img)

        lines: list[OcrLine] = []
        languages: set[str] = set()

        for lang_code, engine in (("en", self._ocr_en), ("hi", self._ocr_hi)):
            result = engine.ocr(np_img, cls=True)
            if not result or not result[0]:
                continue
            for item in result[0]:
                poly, (txt, conf) = item
                if not txt or not txt.strip():
                    continue
                xs = [p[0] for p in poly]
                ys = [p[1] for p in poly]
                bbox = [
                    max(0, min(1000, round(min(ys) / max(1, height) * 1000))),
                    max(0, min(1000, round(min(xs) / max(1, width) * 1000))),
                    max(0, min(1000, round(max(ys) / max(1, height) * 1000))),
                    max(0, min(1000, round(max(xs) / max(1, width) * 1000))),
                ]
                lines.append(OcrLine(text=txt.strip(), confidence=float(conf), bbox_norm=bbox))
                if any("\u0900" <= ch <= "\u097f" for ch in txt):
                    languages.add("hi")
                elif lang_code == "en":
                    languages.add("en")

        raw_text = "\n".join(line.text for line in lines)
        avg_conf = (
            round(sum(line.confidence for line in lines) / len(lines), 4)
            if lines
            else 0.0
        )
        return raw_text, lines, avg_conf, sorted(languages) or ["en"]


def map_ocr_lines_to_lmpc_fields(
    lines: list[OcrLine],
    image_id: str,
    side: str,
    tf_readability: float,
) -> list[dict[str, Any]]:
    """Parses PaddleOCR lines into structured LMPC 2011 declaration fields."""
    patterns: dict[str, tuple[str, re.Pattern[str]]] = {
        "mrp": (
            "Maximum Retail Price (MRP)",
            re.compile(r"(?:MRP|M\.R\.P\.?|अधिकतम\s*खुदरा\s*मूल्य|₹|Rs\.?)\s*[:\-]?\s*.*", re.IGNORECASE),
        ),
        "net_quantity": (
            "Net Quantity",
            re.compile(r"(?:Net\s*(?:Qty|Quantity|Wt\.?|Weight)|शुद्ध\s*मात्रा|नेट\s*वजन)\s*[:\-]?\s*.*", re.IGNORECASE),
        ),
        "unit_sale_price": (
            "Unit Sale Price (USP)",
            re.compile(r"(?:USP|Unit\s*Sale\s*Price|per\s*(?:100\s*g|kg|ml|l|g))\b.*", re.IGNORECASE),
        ),
        "date_mfd": (
            "Manufacture / Packing Date",
            re.compile(r"(?:MFD|Mfg\.?\s*Date|Packed\s*on|PKD|निर्माणाधीन|पैक\s*दिनांक)\s*[:\-]?\s*.*", re.IGNORECASE),
        ),
        "date_expiry": (
            "Use By / Best Before Date",
            re.compile(r"(?:Best\s*Before|Use\s*By|Exp\.?\s*Date|Expiry)\s*[:\-]?\s*.*", re.IGNORECASE),
        ),
        "batch_number": (
            "Batch / Lot Number",
            re.compile(r"(?:Batch|Lot)\s*(?:No\.?|#)?\s*[:\-]?\s*[A-Z0-9\-/]+", re.IGNORECASE),
        ),
        "manufacturer_details": (
            "Manufacturer / Packer Details",
            re.compile(r"(?:Mfg\.?\s*by|Manufactured\s*by|Packed\s*by|निर्माता)\s*[:\-]?\s*.*", re.IGNORECASE),
        ),
        "importer_details": (
            "Importer Details",
            re.compile(r"(?:Imported\s*by|Importer)\s*[:\-]?\s*.*", re.IGNORECASE),
        ),
        "country_of_origin": (
            "Country of Origin",
            re.compile(r"(?:Country\s*of\s*Origin|Origin|Made\s*in)\s*[:\-]?\s*.*", re.IGNORECASE),
        ),
        "consumer_care": (
            "Consumer Care Contact",
            re.compile(r"(?:Consumer\s*Care|Customer\s*Care|Helpline|Toll\s*Free|[A-Z0-9._%+-]+@[A-Z0-9.-]+)", re.IGNORECASE),
        ),
        "fssai_license": (
            "FSSAI License Number",
            re.compile(r"(?:FSSAI|Lic\.?\s*No\.?)\s*[:\-]?\s*\d{14}", re.IGNORECASE),
        ),
        "ingredients": (
            "Ingredients Declaration",
            re.compile(r"(?:Ingredients|सामग्री)\s*[:\-]?\s*.*", re.IGNORECASE),
        ),
    }

    fields: list[dict[str, Any]] = []
    for key, (label, regex) in patterns.items():
        matched_line = next((ln for ln in lines if regex.search(ln.text)), None)
        if matched_line is not None:
            combined_conf = round(max(0.0, min(1.0, matched_line.confidence * tf_readability)), 4)
            status = "present" if combined_conf >= 0.72 else "low_confidence"
            fields.append(
                {
                    "fieldKey": key,
                    "label": label,
                    "rawValue": matched_line.text,
                    "normalizedValue": matched_line.text,
                    "language": "hi" if any("\u0900" <= c <= "\u097f" for c in matched_line.text) else "en",
                    "confidence": combined_conf,
                    "extractionStatus": status,
                    "sourceImageId": image_id,
                    "sourceSide": side,
                    "boundingBox": matched_line.bbox_norm,
                }
            )
    return fields
