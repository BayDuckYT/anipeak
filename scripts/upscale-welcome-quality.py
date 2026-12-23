"""Offline Real-ESRGAN anime 6B inference for the welcome comparison.

Architecture adapted from BasicSR RRDBNet (Apache-2.0) and Real-ESRGAN
(BSD-3-Clause), by Xintao Wang and contributors. See scripts/licenses/.
Download RealESRGAN_x4plus_anime_6B.pth from the official v0.2.2.4 release.
Requires Python, torch, numpy and Pillow. CUDA is recommended.
"""
import argparse
import hashlib
from pathlib import Path

import numpy as np
from PIL import Image
import torch
from torch import nn
from torch.nn import functional as F


class DenseBlock(nn.Module):
    def __init__(self):
        super().__init__()
        for i in range(1, 6):
            setattr(self, f"conv{i}", nn.Conv2d(64 + (i - 1) * 32, 32 if i < 5 else 64, 3, 1, 1))
        self.act = nn.LeakyReLU(0.2, inplace=True)

    def forward(self, x):
        parts = [x]
        for i in range(1, 5):
            parts.append(self.act(getattr(self, f"conv{i}")(torch.cat(parts, 1))))
        return x + self.conv5(torch.cat(parts, 1)) * 0.2


class ResidualBlock(nn.Module):
    def __init__(self):
        super().__init__()
        self.rdb1, self.rdb2, self.rdb3 = DenseBlock(), DenseBlock(), DenseBlock()

    def forward(self, x):
        return x + self.rdb3(self.rdb2(self.rdb1(x))) * 0.2


class Network(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv_first = nn.Conv2d(3, 64, 3, 1, 1)
        self.body = nn.Sequential(*(ResidualBlock() for _ in range(6)))
        for name in ("conv_body", "conv_up1", "conv_up2", "conv_hr"):
            setattr(self, name, nn.Conv2d(64, 64, 3, 1, 1))
        self.conv_last = nn.Conv2d(64, 3, 3, 1, 1)
        self.act = nn.LeakyReLU(0.2, inplace=True)

    def forward(self, x):
        feat = self.conv_first(x)
        feat = feat + self.conv_body(self.body(feat))
        feat = self.act(self.conv_up1(F.interpolate(feat, scale_factor=2, mode="nearest")))
        feat = self.act(self.conv_up2(F.interpolate(feat, scale_factor=2, mode="nearest")))
        return self.conv_last(self.act(self.conv_hr(feat)))


@torch.inference_mode()
def upscale(model, image, device, tile, target_size=(3840, 2160), progress=True):
    src = np.asarray(image.convert("RGB"))
    height, width = src.shape[:2]
    result = np.empty((height * 4, width * 4, 3), dtype=np.uint8)
    pad = 24
    for y in range(0, height, tile):
        for x in range(0, width, tile):
            x1, y1 = min(x + tile, width), min(y + tile, height)
            left, top = max(0, x - pad), max(0, y - pad)
            right, bottom = min(width, x1 + pad), min(height, y1 + pad)
            patch = src[top:bottom, left:right].copy()
            tensor = torch.from_numpy(patch).permute(2, 0, 1).unsqueeze(0).to(device)
            tensor = tensor.half() if device.type == "cuda" else tensor.float()
            output = model(tensor / 255).float().clamp_(0, 1)
            output = output.squeeze(0).permute(1, 2, 0).mul_(255).round_().byte().cpu().numpy()
            result[y * 4:y1 * 4, x * 4:x1 * 4] = output[
                (y - top) * 4:(y1 - top) * 4, (x - left) * 4:(x1 - left) * 4
            ]
        if progress:
            print(f"Processed {min(y + tile, height)}/{height} rows", flush=True)
    return Image.fromarray(result).resize(target_size, Image.Resampling.LANCZOS)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--weights", type=Path, required=True)
    parser.add_argument("--input-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--tile", type=int, default=192)
    args = parser.parse_args()
    expected = "f872d837d3c90ed2e05227bed711af5671a6fd1c9f7d7e91c911a61f155e99da"
    if hashlib.sha256(args.weights.read_bytes()).hexdigest() != expected:
        raise ValueError("Unexpected model checksum")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = Network()
    weights = torch.load(args.weights, map_location="cpu", weights_only=True)
    model.load_state_dict(weights["params_ema"], strict=True)
    model.eval().to(device)
    if device.type == "cuda":
        model.half()
        torch.backends.cudnn.benchmark = True
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for name in ("pepper-scene-1", "pepper-scene-2"):
        with Image.open(args.input_dir / (name + ".png")) as source:
            if source.size != (1920, 1080):
                raise ValueError("Expected a 1920x1080 source")
            print(f"Upscaling {name} on {device}", flush=True)
            result = upscale(model, source, device, args.tile)
            result.save(args.output_dir / (name + "-4k-ai.webp"), "WEBP", quality=93, method=6)


if __name__ == "__main__":
    main()
