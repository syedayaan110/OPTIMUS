"""Build a public, disposable workspace from the same code used by the desktop notebook."""
from pathlib import Path
from shutil import copyfile
from argparse import ArgumentParser
import hashlib

HERE=Path(__file__).resolve().parent
WEB=HERE.parent / 'app' / 'web'
FILES=('index.html','theme.css','demo.js','mark.svg','vercel.json')
REUSE=('engine.js','assistant.js','weights.js','inter.woff2','inter-license.txt','noto-sans-arabic.woff2','noto-sans-arabic-license.txt')
if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('output',type=Path)
    dest=parser.parse_args().output.resolve()
    dest.mkdir(parents=True,exist_ok=True)
    if list(dest.iterdir()):
        raise SystemExit('Provide an empty output directory.')
    for source,names in [(HERE,FILES),(WEB,REUSE)]:
        for name in names:
            dst=dest/name
            copyfile(source/name,dst)
            print(hashlib.sha256(dst.read_bytes()).hexdigest(),name)
