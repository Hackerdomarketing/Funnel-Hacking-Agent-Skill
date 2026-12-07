#!/usr/bin/env python3
"""Transcreve um audio ou video no proprio computador com faster-whisper (nivel 3 da ordem de transcricao do SKILL.md).

Uso:
  python transcrever-local.py <arquivo> <modelo> [idioma]
    modelo: tiny (o mais leve, tente primeiro) ou large-v3 (so se o tiny ficar ruim)
    idioma: pt (padrao), es, en... ou "auto" para detectar sozinho

Grava <arquivo sem extensao>.txt ao lado do arquivo (o nome que o quadro procura) e imprime o caminho.
Na primeira vez o modelo e baixado (tiny: cerca de 75 MB; large-v3: cerca de 3 GB) e fica guardado para as proximas.
"""
import pathlib
import shutil
import subprocess
import sys


def ler_audio(arquivo):
    """Audio mono de 16 kHz lido pelo ffmpeg (a skill ja usa o ffmpeg para as VSLs).
    O leitor embutido do faster-whisper quebra quando a biblioteca de video dele muda de versao; o ffmpeg nao.
    Sem ffmpeg, devolve o caminho e deixa o faster-whisper ler sozinho."""
    if not shutil.which("ffmpeg"):
        return str(arquivo)
    import numpy
    bruto = subprocess.run(
        ["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(arquivo), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
        capture_output=True, check=True,
    ).stdout
    return numpy.frombuffer(bruto, numpy.float32)


def principal(argumentos):
    if len(argumentos) < 2:
        print(__doc__, file=sys.stderr)
        return 2
    arquivo = pathlib.Path(argumentos[0])
    modelo = argumentos[1]
    idioma = argumentos[2] if len(argumentos) > 2 else "pt"
    if not arquivo.is_file():
        print(f"Erro: arquivo nao encontrado: {arquivo}", file=sys.stderr)
        return 1
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("Erro: faster-whisper nao esta instalado neste Python (veja o nivel 3 no SKILL.md).", file=sys.stderr)
        return 1
    # CPU com int8: roda em qualquer Mac, Windows ou Linux, sem placa de video
    transcritor = WhisperModel(modelo, device="cpu", compute_type="int8")
    trechos, _ = transcritor.transcribe(ler_audio(arquivo), language=None if idioma == "auto" else idioma, vad_filter=True)
    texto = "\n".join(trecho.text.strip() for trecho in trechos if trecho.text.strip())
    # "criativo-01.mp4" e "criativo-01.audio.mp3" gravam os dois "criativo-01.txt"
    nome = arquivo.stem[: -len(".audio")] if arquivo.stem.endswith(".audio") else arquivo.stem
    destino = arquivo.with_name(nome + ".txt")
    destino.write_text(texto + "\n", encoding="utf-8")
    print(destino)
    return 0


if __name__ == "__main__":
    sys.exit(principal(sys.argv[1:]))
