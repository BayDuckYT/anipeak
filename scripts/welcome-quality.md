# Welcome quality comparison

The two example crops are from David Revoy's Pepper&Carrot episode 23, licensed CC BY 4.0. The source and attribution are also linked in the comparison UI.

The JavaScript script creates a 1920 × 1080 frame and saves a lossless copy in the system temporary directory. The Python script runs Real-ESRGAN anime 6B on that same frame and produces a 3840 × 2160 WebP. The model runs offline during asset preparation. AI-generated details can differ from the original art.

## Rebuild

Install Python packages torch, numpy and Pillow. CUDA is recommended. Install the project's JavaScript dependencies and make the sharp package available.

Download the [official model weights](https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth). The Python script checks their SHA-256.

Run the following commands from the repository root, substituting the local weights path.

```powershell
node scripts/build-welcome-quality.mjs
python scripts/upscale-welcome-quality.py --weights C:/path/to/RealESRGAN_x4plus_anime_6B.pth --input-dir "$env:TEMP/mahora-1080" --output-dir public/welcome/quality
```

Set `PEPPER_SOURCE_DIR` to a directory containing `pepper-04.jpg` and `pepper-05.jpg` to use local originals. Set `PEPPER_1080_DIR` and pass the same directory to the Python command to change the staging location.

The network implementation is adapted from BasicSR and Real-ESRGAN. Their licenses are included in `scripts/licenses`.

## Reader sample

`upscale-reader-sample.py` processes local source pages named `001.img`, `002.img` and so on. It preserves aspect ratio and sets the long edge to 3840 pixels. The output directory can be reused to resume an interrupted run.

The One Piece chapter 1 sample uses a separate R2 prefix, `manga/one-piece-ai-4k-v1/ch_1/`. Original chapter records and images remain unchanged. The reader only enables this sample when the chapter ID and all 51 source paths match the processed set. A failed AI image falls back to its original.
