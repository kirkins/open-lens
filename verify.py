"""Compare Pages responses with an independently reviewed checkout. No API key needed."""
from http.client import HTTPSConnection
from pathlib import Path
from subprocess import check_output

ROOT = Path(__file__).resolve().parent


def git(*args):
    return check_output(["git", *args], cwd=ROOT)


def download(name, size):
    connection = HTTPSConnection("kirkins.github.io", timeout=15)
    try:
        connection.request("GET", "/open-lens/" + name, headers={"Cache-Control": "no-cache"})
        response = connection.getresponse()
        if response.status != 200:
            raise SystemExit(f"Unexpected HTTP {response.status} for /open-lens/{name}")
        return response.read(size + 1)
    finally:
        connection.close()


def verify(fetch):
    revision = git("rev-parse", "HEAD").decode().strip()

    def compare(name, expected):
        if fetch(name, len(expected)) != expected:
            raise SystemExit(f"Mismatch at /open-lens/{name} for {revision}. Do not enter a token.")

    compare("revision.txt", revision.encode())
    files = git("show", revision + ":./site-files.txt").decode().splitlines()
    for name in files:
        expected = git("show", revision + ":./" + name)
        compare(name, expected)
        if name == "index.html":
            compare("", expected)
    print(f"Pages root and {len(files)} files match {revision}.")


if __name__ == "__main__":
    verify(download)
