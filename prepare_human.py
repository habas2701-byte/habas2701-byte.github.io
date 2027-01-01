"""Add two Apache-licensed voice tables to the existing offline speech engine.
Usage: python3 -B prepare_human.py /path/to/kokoro-js-1.2.1/package/voices
No recordings, microphone input, or network access.
"""
from pathlib import Path
import gzip, hashlib, json, sys

HERE = Path(__file__).resolve().parent
SOURCES = {
    "bm_fable.bin": "f889083196807b4adb15e9204252165f503b8d33d3982e681c52443c49d798f1",
    "am_santa.bin": "61150cf726ab6c5ed7a99f90a304f91f5a72c00c592e89ec94e5df11c319227a",
}

def build(folder):
    table = bytearray()
    for filename, digest in SOURCES.items():
        raw = (folder/filename).read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f"Unexpected file {filename}")
        table += raw[:240*256*4]
    data = gzip.compress(table, compresslevel=5, mtime=0)
    digest = hashlib.sha256(data).hexdigest()
    (HERE/"dist"/"butler"/(digest[:24]+".bin")).write_bytes(data)
    manifest = dict(name="human", size=len(table), parts=[[digest,len(data)]])
    (HERE/"human-pack.json").write_text(json.dumps(manifest,indent=2)+"\n")

if __name__ == "__main__":
    build(Path(sys.argv[1]))
