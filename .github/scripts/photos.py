#!/usr/bin/env python3
"""Clean, stamp, rename and list the photos in copyright/.

Run from the repository root. Needs ExifTool.
"""
import datetime
import html
import pathlib
import re
import subprocess

OWNER = "Likhon Sheikh"
EMAIL = "logicsheikh@atomicmail.io"
PAGE_URL = "https://logicsheikh.github.io/copyright/"
TERMS = "No copying, reposting, editing or AI training without written permission."
FOLDER = pathlib.Path("copyright")
PAGE = FOLDER / "index.html"
EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
NAME = re.compile(r"likhonsheikh-(\d{3,})\.(jpg|png|webp)")
GALLERY = re.compile(r"(<!-- GALLERY:START -->).*?(<!-- GALLERY:END -->)", re.S)


def exiftool(*args):
    result = subprocess.run(
        ["exiftool", *args], check=True, capture_output=True, encoding="utf-8"
    )
    return result.stdout.strip()


def read(tag, path):
    return exiftool("-s3", tag, str(path))


def stamp(path, kind):
    notice = f"© {datetime.date.today().year} {OWNER}. All rights reserved."
    args = [
        "-q", "-overwrite_original",
        # Remove location, device and editing data ...
        "-all=", "--icc_profile:all",
        # ... but keep what controls how the picture looks.
        "-tagsfromfile", "@", "-orientation", "-colorspacetags",
        f"-EXIF:Artist={OWNER}",
        f"-EXIF:Copyright={notice}",
        f"-XMP-dc:Creator={OWNER}",
        f"-XMP-dc:Rights={notice}",
        f"-XMP-photoshop:Credit={OWNER}",
        f"-XMP-iptcCore:CreatorWorkEmail={EMAIL}",
        "-XMP-xmpRights:Marked=True",
        f"-XMP-xmpRights:UsageTerms={TERMS}",
        f"-XMP-xmpRights:WebStatement={PAGE_URL}",
        f"-XMP-plus:LicensorURL={PAGE_URL}",
    ]
    if kind == "jpg":
        args += [
            "-IPTC:CodedCharacterSet=UTF8",
            f"-IPTC:By-line={OWNER}",
            f"-IPTC:Credit={OWNER}",
            f"-IPTC:CopyrightNotice={notice}",
        ]
    exiftool(*args, str(path))


def process():
    photos = sorted(p for p in FOLDER.iterdir() if p.suffix.lower() in EXTENSIONS)
    numbers = [int(m[1]) for p in photos if (m := NAME.fullmatch(p.name))]
    number = max(numbers, default=0)

    for photo in photos:
        try:
            kind = read("-FileTypeExtension", photo)
            if kind not in {"jpg", "png", "webp"}:
                print(f"::warning::Skipped {photo.name}: not a JPG, PNG or WebP")
                continue
            named = NAME.fullmatch(photo.name)
            if named and read("-XMP-xmpRights:WebStatement", photo) == PAGE_URL:
                continue
            stamp(photo, kind)
            if not named:
                number += 1
                target = FOLDER / f"likhonsheikh-{number:03d}.{kind}"
                photo.rename(target)
                print(f"{photo.name} -> {target.name}")
        except subprocess.CalledProcessError as error:
            print(f"::warning::Skipped {photo.name}: {error.stderr.strip()}")


def build_gallery():
    photos = sorted(
        (int(m[1]), p) for p in FOLDER.iterdir() if (m := NAME.fullmatch(p.name))
    )
    figures = [
        f'<figure>\n<img src="{photo.name}" alt="Protected photo {index}" loading="lazy">\n'
        f'<figcaption>{html.escape(read("-XMP-dc:Rights", photo))}</figcaption>\n</figure>'
        for index, (_, photo) in enumerate(photos, 1)
    ]
    block = "\n".join(figures) or "<p>No photos yet.</p>"
    page = PAGE.read_text(encoding="utf-8")
    PAGE.write_text(
        GALLERY.sub(lambda m: f"{m[1]}\n{block}\n{m[2]}", page), encoding="utf-8"
    )


if __name__ == "__main__":
    process()
    build_gallery()
