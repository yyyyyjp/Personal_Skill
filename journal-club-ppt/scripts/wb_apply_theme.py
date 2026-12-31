#!/usr/bin/env python3
"""Recolor K105 .slide templates from the blue baseline to the selected theme.

WorkBuddy adaptation: the DSL templates under ``examples/slides`` are authored
with the blue palette. The user-confirmed theme must therefore be applied before
pages are written. Doing that by hand in every page is error prone, so this
script performs the substitution mechanically and reports exactly what changed.

Only the six palette roles recorded in ``assets/theme-palettes.json`` are
rewritten. Any other hex colour in a template is left untouched and reported as
unmapped, so a mismatch is visible instead of silently shipped.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parents[1]
CATALOG = SKILL_ROOT / "assets/theme-palettes.json"
BASELINE = "blue"
HEX = re.compile(r"#[0-9A-Fa-f]{6}\b")


class ThemeError(ValueError):
    pass


def load_palettes():
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    palettes = {t["theme_id"]: t["colors"] for t in data.get("themes", [])}
    if BASELINE not in palettes:
        raise ThemeError(f"配色目录缺少基准主题 {BASELINE}：{CATALOG}")
    return palettes


def build_mapping(source, target):
    mapping = {}
    for role, value in source.items():
        wanted = target.get(role)
        if not wanted:
            continue
        if wanted.lstrip("#").upper() == value.lstrip("#").upper():
            continue
        mapping[value.lstrip("#").upper()] = wanted.lstrip("#").upper()
    return mapping


def convert(text, mapping):
    counts = {}

    def replace(match):
        key = match.group(0)[1:].upper()
        if key not in mapping:
            return match.group(0)
        counts[key] = counts.get(key, 0) + 1
        return "#" + mapping[key]

    return HEX.sub(replace, text), counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--theme", required=True, help="blue / teal / red / purple")
    parser.add_argument("--src", required=True, type=Path, help="模板目录，含 *.slide")
    parser.add_argument("--out", required=True, type=Path, help="输出目录，可等于 --src 之外的项目 slides 目录")
    parser.add_argument("--dry-run", action="store_true", help="只统计，不写文件")
    args = parser.parse_args()

    try:
        palettes = load_palettes()
        if args.theme not in palettes:
            raise ThemeError(f"未知主题 {args.theme}；可用：{', '.join(sorted(palettes))}")
        if not args.src.is_dir():
            raise ThemeError(f"模板目录不存在：{args.src}")

        mapping = build_mapping(palettes[BASELINE], palettes[args.theme])
        target_values = {v.lstrip("#").upper() for v in palettes[args.theme].values()}
        files = sorted(args.src.glob("*.slide"))
        if not files:
            raise ThemeError(f"目录内没有 .slide 文件：{args.src}")

        report = {"status": "ok", "theme": args.theme, "baseline": BASELINE,
                  "mapping": {("#" + k): ("#" + v) for k, v in mapping.items()},
                  "files": [], "unmapped": {}, "dry_run": args.dry_run}

        if not args.dry_run:
            args.out.mkdir(parents=True, exist_ok=True)

        for path in files:
            text = path.read_text(encoding="utf-8")
            converted, counts = convert(text, mapping)
            total = sum(counts.values())
            report["files"].append({"file": path.name, "replacements": total,
                                    "by_color": {("#" + k): v for k, v in counts.items()}})
            for match in HEX.findall(text):
                key = match[1:].upper()
                if key not in mapping and key not in target_values:
                    report["unmapped"][("#" + key)] = report["unmapped"].get(("#" + key), 0) + 1
            if not args.dry_run:
                (args.out / path.name).write_text(converted, encoding="utf-8")

        report["entries"] = len(files)
        report["total_replacements"] = sum(f["replacements"] for f in report["files"])
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    except ThemeError as exc:
        print(json.dumps({"status": "error", "message": str(exc)}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
