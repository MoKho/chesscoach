# Maia weight files

The app requires compatible ONNX exports at:

- `maia-1100.onnx`
- `maia-1500.onnx`
- `maia-1900.onnx`

These verified LC0-exported Maia weights are bundled. They are licensed GPL-3.0-or-later. The model must expose an LC0-style float32 input shaped `[1, 112, 8, 8]` and an 1,858-move policy output. A WDL output is optional for evaluation.
