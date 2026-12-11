"""
Robô conferente das teses da Análise diária da Legacy Research.

Roda no GitHub Actions depois do fechamento. Lê no Supabase as teses de
formato fixo que ainda não foram conferidas, busca o fechamento do dia no
Yahoo Finance e grava "acertou" ou "errou", com o fechamento e a variação.

Teses livres e do mini índice (sem fonte gratuita de fechamento) não passam por
aqui: a equipe marca o resultado no team.

O endereço do projeto (SUPABASE_URL) fica no workflow. A chave secreta
(SUPABASE_SECRET_KEY, sb_secret_...) fica nos segredos do GitHub
(Settings > Secrets and variables > Actions). Sem ela, o robô avisa e
termina sem erro.
"""
import json
import os
import sys
import urllib.request
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

BRT = ZoneInfo("America/Sao_Paulo")
TICKERS = {"ibov": "^BVSP", "usd": "BRL=X", "spx": "^GSPC", "ndx": "^IXIC", "brent": "BZ=F", "btc": "BTC-USD"}
NOMES = {"ibov": "Ibovespa", "usd": "Dólar", "spx": "S&P 500", "ndx": "Nasdaq", "brent": "Brent", "btc": "Bitcoin"}
FECHAMENTO_PRONTO = time(18, 30)  # antes disso, o dia de hoje ainda não conta como fechado
DIAS_SEM_PREGAO = 4               # dia sem dado há mais que isso = não houve pregão


def br(n: float, casas: int = 0) -> str:
    s = f"{n:,.{casas}f}"
    return s.replace(",", "X").replace(".", ",").replace("X", ".")


def valor(ativo: str, v: float) -> str:
    if ativo == "usd":
        return f"R$ {br(v, 4)}"
    if ativo == "brent":
        return f"US$ {br(v, 2)}"
    if ativo == "btc":
        return f"US$ {br(v)}"
    return f"{br(v)} pontos"


def avaliar(t: dict, fech: float, anterior: float):
    """Devolve (acertou: bool, explicacao: str, variacao: float)."""
    var = fech / anterior - 1
    c = t["condicao"]
    if c == "alta":
        ok = fech > anterior
    elif c == "queda":
        ok = fech < anterior
    elif c == "acima":
        ok = fech > float(t["nivel"])
    elif c == "abaixo":
        ok = fech < float(t["nivel"])
    elif c == "entre":
        ok = float(t["nivel"]) <= fech <= float(t["nivel2"])
    else:
        raise ValueError(f"condição desconhecida: {c}")
    sinal = "+" if var >= 0 else "−"
    texto = f"{NOMES[t['ativo']]} fechou em {valor(t['ativo'], fech)} ({sinal}{br(abs(var) * 100, 2)}% no dia)."
    if c in ("acima", "abaixo"):
        texto += f" O nível da tese era {valor(t['ativo'], float(t['nivel']))}."
    elif c == "entre":
        texto += f" A faixa da tese era de {valor(t['ativo'], float(t['nivel']))} a {valor(t['ativo'], float(t['nivel2']))}."
    return ok, texto, var


def api(url: str, chave: str, metodo: str = "GET", corpo=None):
    cab = {"apikey": chave, "Content-Type": "application/json", "Prefer": "return=minimal"}
    if chave.startswith("eyJ"):  # chave antiga (service_role) também vai no Authorization
        cab["Authorization"] = f"Bearer {chave}"
    dados = json.dumps(corpo).encode() if corpo is not None else None
    req = urllib.request.Request(url, data=dados, headers=cab, method=metodo)
    with urllib.request.urlopen(req, timeout=30) as r:
        txt = r.read().decode()
        return json.loads(txt) if txt else None


def fechamentos(ativo: str, inicio: date, fim: date) -> dict:
    """{data_iso: fechamento} de um ativo, do Yahoo Finance."""
    import yfinance as yf

    tabela = yf.download(TICKERS[ativo], start=inicio.isoformat(), end=(fim + timedelta(days=1)).isoformat(),
                         interval="1d", progress=False, auto_adjust=False)
    if tabela is None or tabela.empty:
        return {}
    serie = tabela["Close"]
    if hasattr(serie, "columns"):
        serie = serie.iloc[:, 0]
    return {i.date().isoformat(): float(v) for i, v in serie.dropna().items()}


def conferir(teses: list, agora: datetime, buscar=fechamentos) -> list:
    """Devolve a lista de atualizações {id, campos} para gravar."""
    hoje = agora.date()
    prontas = [t for t in teses if date.fromisoformat(t["dia"]) < hoje
               or (date.fromisoformat(t["dia"]) == hoje and agora.time() >= FECHAMENTO_PRONTO)]
    if not prontas:
        return []
    inicio = min(date.fromisoformat(t["dia"]) for t in prontas) - timedelta(days=12)
    series = {a: buscar(a, inicio, hoje) for a in {t["ativo"] for t in prontas}}
    saida = []
    for t in prontas:
        s, d = series.get(t["ativo"], {}), t["dia"]
        if d not in s:
            if (hoje - date.fromisoformat(d)).days > DIAS_SEM_PREGAO:
                saida.append({"id": t["id"], "campos": {
                    "explicacao": "Não houve pregão neste dia. A tese não conta no placar.",
                    "conferido_em": agora.isoformat()}})
            continue
        anteriores = [k for k in s if k < d]
        if not anteriores:
            continue
        ok, texto, var = avaliar(t, s[d], s[max(anteriores)])
        saida.append({"id": t["id"], "campos": {
            "resultado": "acertou" if ok else "errou", "explicacao": texto,
            "fechamento": round(s[d], 4), "variacao": round(var, 6), "conferido_em": agora.isoformat()}})
    return saida


def main() -> None:
    url, chave = os.environ.get("SUPABASE_URL", "").rstrip("/"), os.environ.get("SUPABASE_SECRET_KEY", "")
    if not url or not chave:
        print("Sem SUPABASE_URL ou SUPABASE_SECRET_KEY: nada a conferir (confira os segredos do GitHub).")
        return
    agora = datetime.now(BRT).replace(tzinfo=None)
    filtro = f"select=*&conferido_em=is.null&ativo=not.in.(livre,win)&dia=lte.{agora.date().isoformat()}&order=dia"
    teses = api(f"{url}/rest/v1/teses?{filtro}", chave) or []
    print(f"{len(teses)} tese(s) aguardando conferência.")
    erros = 0
    for u in conferir(teses, agora):
        try:
            api(f"{url}/rest/v1/teses?id=eq.{u['id']}", chave, "PATCH", u["campos"])
            print(f"Tese {u['id']}: {u['campos'].get('resultado', 'sem pregão')} · {u['campos']['explicacao']}")
        except Exception as e:  # segue com as outras
            erros += 1
            print(f"Tese {u['id']}: falhou ao gravar ({e})", file=sys.stderr)
    if erros:
        sys.exit(1)


if __name__ == "__main__":
    main()
