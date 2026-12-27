"""Prepare optional reader copies without modifying source pages.

Uses the same Real-ESRGAN anime 6B implementation as the welcome comparison.
See welcome-quality.md for dependencies and the official weights.
"""
import argparse
import hashlib
import importlib.util
from pathlib import Path

import torch
from PIL import Image

spec = importlib.util.spec_from_file_location("quality_model", Path(__file__).with_name("upscale-welcome-quality.py"))
quality = importlib.util.module_from_spec(spec)
spec.loader.exec_module(quality)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--weights", type=Path, required=True)
    parser.add_argument("--input-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--limit", type=int)
    parser.add_argument("--tile", type=int, default=192)
    parser.add_argument("--scale-mode", choices=("long-edge-3840", "four-x"), default="long-edge-3840")
    args = parser.parse_args()
    expected = "f872d837d3c90ed2e05227bed711af5671a6fd1c9f7d7e91c911a61f155e99da"
    if hashlib.sha256(args.weights.read_bytes()).hexdigest() != expected:
        raise ValueError("Unexpected model checksum")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = quality.Network()
    model.load_state_dict(torch.load(args.weights, map_location="cpu", weights_only=True)["params_ema"])
    model.eval().to(device)
    if device.type == "cuda":
        model.half()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    files = sorted(args.input_dir.glob("*.img"))
    if args.limit:
        files = files[:args.limit]
    for source in files:
        target = args.output_dir / (source.stem + ".webp")
        if target.exists():
            continue
        with Image.open(source) as image:
            width, height = image.size
            if args.scale_mode == "four-x":
                # WebP cannot encode an edge longer than 16,383 pixels. Preserve
                # the full page and use 4x unless that container limit requires
                # a smaller scale for an unusually tall source strip.
                scale = min(4.0, 16000 / max(width, height))
                size = (round(width * scale), round(height * scale))
            else:
                scale = 3840 / max(width, height)
                size = (round(width * scale), round(height * scale))
            result = quality.upscale(model, image, device, args.tile, target_size=size, progress=False)
            temporary = target.with_suffix(".tmp")
            result.save(temporary, "WEBP", quality=91, method=4)
            temporary.replace(target)
        print(f"{source.name}: {width}x{height} -> {size[0]}x{size[1]}", flush=True)


if __name__ == "__main__":
    main()
