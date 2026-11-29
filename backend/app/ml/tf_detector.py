import io
import os
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class TfVisionAssessment:
    readability_score: float
    glare_or_blur_risk: float
    tamper_sticker_risk: float
    veg_mark_prediction: str  # 'veg' | 'non_veg' | 'unknown'
    model_source: str


class TensorFlowLabelInspector:
    """
    Runs TensorFlow (Keras MobileNetV2 multi-head classifier) on package images
    to assess print readability, glare/blur degradation, sticker tampering risk,
    and vegetarian/non-vegetarian dot mark classification.
    """

    def __init__(self, model_path: str) -> None:
        self.model_path = model_path
        self._model: Any = None
        self._tf: Any = None
        self._load_attempted = False

    def _ensure_loaded(self) -> None:
        if self._load_attempted:
            return
        self._load_attempted = True
        try:
            import tensorflow as tf  # type: ignore

            self._tf = tf
            if os.path.exists(self.model_path):
                self._model = tf.keras.models.load_model(self.model_path)
        except Exception:
            self._model = None

    def assess_image(self, image_bytes: bytes) -> TfVisionAssessment:
        self._ensure_loaded()
        if self._model is not None and self._tf is not None:
            import numpy as np  # type: ignore
            from PIL import Image  # type: ignore

            img = Image.open(io.BytesIO(image_bytes)).convert("RGB").resize((224, 224))
            arr = np.asarray(img, dtype=np.float32) / 255.0
            batch = np.expand_dims(arr, axis=0)
            preds = self._model.predict(batch, verbose=0)

            # Expected model output vector: [readability, blur_risk, tamper_risk, veg_prob, non_veg_prob]
            scores = preds[0].tolist() if hasattr(preds[0], "tolist") else list(preds[0])
            readability = float(max(0.0, min(1.0, scores[0])))
            blur_risk = float(max(0.0, min(1.0, scores[1])))
            tamper_risk = float(max(0.0, min(1.0, scores[2])))
            veg_prob = float(scores[3]) if len(scores) > 3 else 0.0
            non_veg_prob = float(scores[4]) if len(scores) > 4 else 0.0
            veg_pred = (
                "veg"
                if veg_prob > 0.6 and veg_prob > non_veg_prob
                else "non_veg" if non_veg_prob > 0.6 else "unknown"
            )
            return TfVisionAssessment(
                readability_score=round(readability, 4),
                glare_or_blur_risk=round(blur_risk, 4),
                tamper_sticker_risk=round(tamper_risk, 4),
                veg_mark_prediction=veg_pred,
                model_source="tensorflow-keras-mobilenetv2",
            )

        # Fallback computer-vision signal estimator if weights have not been trained yet
        try:
            import cv2  # type: ignore
            import numpy as np  # type: ignore

            np_buf = np.frombuffer(image_bytes, dtype=np.uint8)
            frame = cv2.imdecode(np_buf, cv2.IMREAD_COLOR)
            if frame is not None:
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
                readability = max(0.25, min(0.99, lap_var / 250.0))
                blur_risk = max(0.01, min(0.95, 1.0 - readability))
                return TfVisionAssessment(
                    readability_score=round(readability, 4),
                    glare_or_blur_risk=round(blur_risk, 4),
                    tamper_sticker_risk=0.08,
                    veg_mark_prediction="unknown",
                    model_source="opencv-laplacian-fallback",
                )
        except Exception:
            pass

        return TfVisionAssessment(
            readability_score=0.85,
            glare_or_blur_risk=0.15,
            tamper_sticker_risk=0.05,
            veg_mark_prediction="unknown",
            model_source="baseline-default",
        )
