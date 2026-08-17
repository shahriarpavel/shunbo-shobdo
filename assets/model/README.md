# YAMNet TFJS Model Files

This directory should contain the **YAMNet TensorFlow.js model** files for on-device sound classification.

## 📥 How to Download and Prepare the Model

### Option 1: Convert from TensorFlow Hub (Recommended)

1. Install Python dependencies:
   ```bash
   pip install tensorflowjs tensorflow tensorflow-hub
   ```

2. Convert the model:
   ```bash
   tensorflowjs_converter \
     --input_format=tf_hub \
     'https://tfhub.dev/google/yamnet/1' \
     ./
   ```

3. This will create:
   - `model.json` — Model architecture and metadata
   - `group1-shard1of1.bin` (or multiple shards) — Model weights (~5-6 MB)

### Option 2: Download Pre-Converted

Check these sources for pre-converted TFJS models:
- [TensorFlow.js Model Gallery](https://www.tensorflow.org/js/models)
- [Hugging Face - YAMNet](https://huggingface.co/models?search=yamnet)

## 📁 Expected Files

After setup, this directory should contain:
```
assets/model/
├── model.json              # Model architecture
├── group1-shard1of1.bin    # Weight shard(s)
└── README.md               # This file
```

## ⚙️ Integration Steps

After placing the model files here:

1. Open `src/constants.ts`
2. Set `MODEL_CONFIG.USE_DEMO_MODE = false`
3. Open `src/ml/modelLoader.ts`
4. Uncomment the `bundleResourceIO` loading code and update paths
5. Rebuild the app with `npx expo run:android`

## ⚠️ Important Notes

- **Model size**: YAMNet TFJS is approximately 5-6 MB
- **Input format**: Expects 16kHz mono audio, 0.975s (15600 samples)
- **Output**: 521 class scores per audio frame
- **The app runs in demo mode** until this model is configured
- **Metro config**: `metro.config.js` already includes `.bin` in asset extensions
