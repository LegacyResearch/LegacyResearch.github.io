"""
Velas do Ibovespa para a página Análise diária da Legacy Research.

Busca no Yahoo Finance (^BVSP) as velas do Ibovespa e grava dois arquivos:

- dados/ibov/velas_diarias.json: uma vela por pregão desde 2020
  (abertura, máxima, mínima e fechamento), com a data no formato AAAA-MM-DD.
- dados/ibov/velas_60min.json: velas de 1 hora dos últimos ~6 meses,
  com o horário em segundos desde 1970 (UTC). A página converte para Brasília.

Por segurança, se o Yahoo devolver bem menos velas do que já temos
(falha de dados), o arquivo antigo é mantido e nada é sobrescrito.
"""
import json
import math
import sys
from datetime import datetime, time, timezone
from zoneinfo import ZoneInfo
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
PASTA = RAIZ / "dados" / "ibov"
TICKER = "^BVSP"
INICIO_DIARIO = "2020-01-01"
BRT = ZoneInfo("America/Sao_Paulo")
FECHOU = time(18, 30)  # antes disso, a vela de hoje ainda está se formando e fica de fora


def baixar(**kwargs):
    import yfinance as yf

    tabela = yf.download(TICKER, progress=False, auto_adjust=False, **kwargs)
    if tabela is None or tabela.empty:
        return None
    if hasattr(tabela.columns, "levels"):  # versões novas devolvem colunas com o ticker
        tabela.columns = tabela.columns.get_level_values(0)
    return tabela[["Open", "High", "Low", "Close"]].dropna()


def vela_ok(o, h, l, c) -> bool:
    vals = (o, h, l, c)
    if any(math.isnan(v) or v <= 0 for v in vals):
        return False
    return l <= min(o, c) + 1e-6 and h >= max(o, c) - 1e-6


def diarias() -> list:
    tabela = baixar(start=INICIO_DIARIO, interval="1d")
    if tabela is None:
        return []
    agora = datetime.now(BRT)
    hoje = agora.date().isoformat() if agora.time() < FECHOU else None
    velas = []
    for i, r in tabela.iterrows():
        o, h, l, c = (float(r[k]) for k in ("Open", "High", "Low", "Close"))
        if not vela_ok(o, h, l, c) or i.date().isoformat() == hoje:
            continue
        velas.append({"t": i.date().isoformat(), "o": round(o), "h": round(h), "l": round(l), "c": round(c)})
    return velas


def horarias() -> list:
    tabela = baixar(period="180d", interval="60m")
    if tabela is None:
        return []
    velas = []
    for i, r in tabela.iterrows():
        o, h, l, c = (float(r[k]) for k in ("Open", "High", "Low", "Close"))
        if not vela_ok(o, h, l, c):
            continue
        ts = i.to_pydatetime()
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        velas.append({"t": int(ts.timestamp()), "o": round(o), "h": round(h), "l": round(l), "c": round(c)})
    return velas


def gravar(nome: str, velas: list, minimo: int) -> None:
    caminho = PASTA / nome
    antigas = []
    if caminho.exists():
        antigas = json.loads(caminho.read_text(encoding="utf-8")).get("velas", [])
    if len(velas) < minimo or len(velas) < len(antigas) * 0.8:
        print(f"{nome}: o Yahoo devolveu só {len(velas)} velas (antes: {len(antigas)}). Mantive o arquivo antigo.",
              file=sys.stderr)
        return
    dados = {
        "ativo": "Ibovespa",
        "fonte": "Yahoo Finance (^BVSP)",
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "velas": velas,
    }
    caminho.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    ultima = velas[-1]
    print(f"{nome}: {len(velas)} velas. Última: {ultima['t']} · fechamento {ultima['c']:,}".replace(",", "."))


def main() -> None:
    PASTA.mkdir(parents=True, exist_ok=True)
    gravar("velas_diarias.json", diarias(), minimo=200)
    gravar("velas_60min.json", horarias(), minimo=100)


if __name__ == "__main__":
    main()
