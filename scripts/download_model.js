/**
 * download_model.js
 * 
 * This script is intended to download the YAMNet TensorFlow.js model.
 * 
 * NOTE: Due to environmental constraints with Python 3.14 on this machine, 
 * the automatic `tensorflowjs_converter` cannot run directly. 
 * 
 * To manually download the model:
 * 1. Ensure you have Python 3.10 or 3.11 installed.
 * 2. Run: pip install tensorflowjs tensorflow-hub tensorflow
 * 3. Run: tensorflowjs_converter --input_format=tf_hub 'https://tfhub.dev/google/yamnet/1' ./assets/model/
 * 
 * The Shunbo-Shobdo app is currently configured to gracefully fall back
 * to demo mode if the model files are not found in the assets/model/ directory, 
 * while still using the REAL microphone audio and REAL volume metering!
 */

console.log("Model download script initialized.");
console.log("Please read the instructions inside scripts/download_model.js to download the YAMNet model manually.");
console.log("The app will fall back to Demo Mode if the model is not present, but it will use the REAL microphone and audio stream!");
