"""
Placar diário das Teses do Mês da Legacy Research.

Para cada tese em dados/teses/<id>/config.json, busca os fechamentos do
Ibovespa (^BVSP), do dólar (BRL=X) e da Nasdaq Composite (^IXIC) no Yahoo
Finance desde o marco zero e acrescenta os dias novos em placar.csv.

A linha do marco zero é fixa (valores de fechamento publicados no dia) e
nunca é reescrita. Dias já gravados também não mudam: o placar só cresce.
"""
import csv
import json
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
PASTA_TESES = RAIZ / "dados" / "teses"
TICKERS = {"ibov": "^BVSP", "usd": "BRL=X", "nasdaq": "^IXIC"}
CAMPOS = ["data", "ibov", "usd", "nasdaq", "fonte"]


def buscar_fechamentos(inicio: date, fim: date) -> dict:
    """Devolve {data_iso: {"ibov": x, "usd": y, "nasdaq": z}} só com dias que têm os três valores."""
    import yfinance as yf

    series = {}
    for campo, ticker in TICKERS.items():
        tabela = yf.download(
            ticker,
            start=inicio.isoformat(),
            end=(fim + timedelta(days=1)).isoformat(),
            interval="1d",
            progress=False,
            auto_adjust=False,
        )
        if tabela is None or tabela.empty:
            print(f"Sem dados para {ticker}", file=sys.stderr)
            return {}
        fechamento = tabela["Close"]
        if hasattr(fechamento, "columns"):  # versões novas devolvem uma coluna por ticker
            fechamento = fechamento.iloc[:, 0]
        series[campo] = {i.date().isoformat(): float(v) for i, v in fechamento.dropna().items()}

    dias = set(series["ibov"]) & set(series["usd"]) & set(series["nasdaq"])
    return {d: {c: series[c][d] for c in TICKERS} for d in sorted(dias)}


def ler_placar(caminho: Path) -> list:
    if not caminho.exists():
        return []
    with caminho.open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def gravar_placar(caminho: Path, linhas: list) -> None:
    with caminho.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=CAMPOS)
        w.writeheader()
        w.writerows(linhas)


def atualizar(pasta: Path, hoje: date, buscar=buscar_fechamentos) -> int:
    cfg = json.loads((pasta / "config.json").read_text(encoding="utf-8"))
    mz = cfg["marco_zero"]
    inicio = date.fromisoformat(mz["data"])
    fim_tese = date.fromisoformat(cfg["fim"])
    ate = min(hoje, fim_tese)

    caminho = pasta / "placar.csv"
    linhas = ler_placar(caminho)
    if not linhas or linhas[0]["data"] != mz["data"]:
        linhas = [{
            "data": mz["data"], "ibov": mz["ibov"], "usd": mz["usd"],
            "nasdaq": mz["nasdaq"], "fonte": "marco zero",
        }] + [l for l in linhas if l["data"] > mz["data"]]

    ja_tem = {l["data"] for l in linhas}
    novos = buscar(inicio + timedelta(days=1), ate)
    acrescentados = 0
    for d, v in novos.items():
        if d <= mz["data"] or d in ja_tem or d > ate.isoformat():
            continue
        linhas.append({
            "data": d,
            "ibov": round(v["ibov"], 2),
            "usd": round(v["usd"], 4),
            "nasdaq": round(v["nasdaq"], 2),
            "fonte": "Yahoo Finance",
        })
        acrescentados += 1

    linhas.sort(key=lambda l: l["data"])
    gravar_placar(caminho, linhas)

    u = linhas[-1]
    r_ibov = (float(u["ibov"]) / float(u["usd"])) / (float(mz["ibov"]) / float(mz["usd"])) - 1
    r_nas = float(u["nasdaq"]) / float(mz["nasdaq"]) - 1
    print(f"{cfg['titulo']}: +{acrescentados} dia(s). Último {u['data']}: "
          f"Ibov em US$ {r_ibov:+.2%} · Nasdaq {r_nas:+.2%} · dólar R$ {float(u['usd']):.4f}")
    return acrescentados


def main() -> None:
    hoje = datetime.utcnow().date()
    for config in sorted(PASTA_TESES.glob("*/config.json")):
        atualizar(config.parent, hoje)


if __name__ == "__main__":
    main()
