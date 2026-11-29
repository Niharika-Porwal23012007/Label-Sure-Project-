"""
Training entrypoint for LabelSure's TensorFlow Keras MobileNetV2 multi-head
package label quality, sticker-tampering, and Veg/Non-Veg mark detector.

Usage:
    python -m app.ml.train_tf_label_model --data-dir /data/labelsure --output /app/models/label_quality_mobilenetv2.keras
"""

import argparse
import os
import tensorflow as tf  # type: ignore


def build_label_inspector_model(input_shape: tuple[int, int, int] = (224, 224, 3)) -> tf.keras.Model:
    base_model = tf.keras.applications.MobileNetV2(
        input_shape=input_shape,
        include_top=False,
        weights="imagenet",
    )
    base_model.trainable = False

    inputs = tf.keras.Input(shape=input_shape)
    x = tf.keras.layers.Rescaling(2.0, offset=-1.0)(inputs)
    x = base_model(x, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.2)(x)
    x = tf.keras.layers.Dense(128, activation="relu")(x)
    # 5 sigmoid heads: [readability, blur_risk, tamper_risk, veg_prob, non_veg_prob]
    outputs = tf.keras.layers.Dense(5, activation="sigmoid", name="label_scores")(x)

    model = tf.keras.Model(inputs=inputs, outputs=outputs, name="labelsure_tf_inspector")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="binary_crossentropy",
        metrics=["mae"],
    )
    return model


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", required=False, default="")
    parser.add_argument("--output", required=False, default="/app/models/label_quality_mobilenetv2.keras")
    parser.add_argument("--epochs", type=int, default=8)
    args = parser.parse_args()

    model = build_label_inspector_model()
    os.makedirs(os.path.dirname(args.output), exist_ok=True)
    if args.data_dir and os.path.isdir(args.data_dir):
        ds = tf.keras.utils.image_dataset_from_directory(
            args.data_dir,
            image_size=(224, 224),
            batch_size=16,
        )
        # Example multi-label mapping hook for custom dataset annotations
        ds = ds.map(lambda img, lbl: (img, tf.one_hot(tf.minimum(lbl, 4), depth=5)))
        model.fit(ds, epochs=args.epochs)
    model.save(args.output)
    print(f"Saved TensorFlow model to {args.output}")


if __name__ == "__main__":
    main()
