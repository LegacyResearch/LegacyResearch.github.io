"""Indicadores do dia e Boletim Focus para o Robô das Notícias. Só contas e fontes oficiais, sem IA.

  Repórter: descobre o que saiu e mede quanto a bolsa andou logo depois.
  Editor:   confere a mesma janela no dólar e compara os dois com o que é normal naquele horário.
  Conclusão: "Mexeu" só quando os dois veem movimento fora do normal. Se discordam, "Sinal misto".

Andar na mesma hora não prova que o indicador foi a causa; por isso o texto diz o que aconteceu e não o porquê.
"""
import csv, datetime as dt, json, re, statistics, sys, urllib.request
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

BRT = ZoneInfo("America/Sao_Paulo")
RAIZ = Path(__file__).resolve().parent
UA = {"User-Agent": "Mozilla/5.0 (LegacyResearch-noticias; +https://legacyresearch.github.io)"}
VEZES, MINIMO = 1.5, .15        # fora do normal = pelo menos 1,5 vez o movimento típico do horário e 0,15%

# ---------- resultados oficiais ----------
# código, nome, país, hora em que costuma sair (Brasília), conta, formato, chave na agenda, palavras para achar a manchete
BC = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.{}/dados/ultimos/14?formato=json"
FED = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={}"
SERIES = [
    ("BC", "433", "IPCA", "BR", "09:00", "nivel", "{:.2f}%", "ipca", r"ipca(?!-15)|inflacao oficial"),
    ("BC", "7478", "IPCA-15", "BR", "09:00", "nivel", "{:.2f}%", "ipca15", r"ipca-15|previa da inflacao"),
    ("BC", "189", "IGP-M", "BR", "08:00", "nivel", "{:.2f}%", "igpm", r"igp-m"),
    ("BC", "24369", "Desemprego (PNAD)", "BR", "09:00", "nivel", "{:.1f}%", "pnad", r"desemprego|pnad|mercado de trabalho"),
    ("BC", "28763", "Empregos com carteira (Caged)", "BR", None, "dif_mil", "{:+.1f} mil", "caged", r"caged|mil empregos"),
    ("BC", "24364", "Atividade econômica (IBC-Br)", "BR", "09:00", "var", "{:+.1f}%", "ibcbr", r"ibc-br|previa do pib"),
    ("FED", "CPIAUCSL", "Inflação dos EUA (CPI, no mês)", "EUA", None, "var", "{:+.1f}%", "cpi", r"\bcpi\b|inflacao (dos|nos) (eua|estados unidos)"),
    ("FED", "PCEPILFE", "Inflação PCE, núcleo (no mês)", "EUA", None, "var", "{:+.1f}%", "pce", r"\bpce\b"),
    ("FED", "PAYEMS", "Vagas de trabalho nos EUA (payroll)", "EUA", None, "dif", "{:+.0f} mil", "payroll", r"payroll"),
    ("FED", "UNRATE", "Desemprego nos EUA", "EUA", None, "nivel", "{:.1f}%", "desemprego", r"desemprego nos eua"),
    ("FED", "RSAFS", "Vendas no varejo dos EUA", "EUA", None, "var", "{:+.1f}%", "varejo", r"varejo (dos|nos) eua"),
    ("FED", "ICSA", "Pedidos de seguro-desemprego nos EUA", "EUA", None, "mil", "{:.0f} mil", "jobless", r"seguro-desemprego nos eua"),
    ("FED", "A191RL1Q225SBEA", "PIB dos EUA (ritmo anual)", "EUA", None, "nivel", "{:.1f}%", "pib", r"pib (dos|nos) eua"),
    ("FED", "DFEDTARU", "Juros do Fed (teto da faixa)", "EUA", None, "nivel", "{:.2f}%", "fomc", r"\bfed\b.*juros"),
    ("FED", "ECBDFR", "Juros da zona do euro", "EUR", None, "nivel", "{:.2f}%", "juros", r"\bbce\b.*juros"),
]
DIARIAS = {"DFEDTARU", "ECBDFR"}      # têm valor todo dia: só contam como novidade quando o número muda


def baixar(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
        return r.read().decode("utf-8")


def serie(origem, codigo):
    if origem == "BC":
        return [("-".join(reversed(x["data"].split("/"))), float(x["valor"])) for x in json.loads(baixar(BC.format(codigo)))]
    return [(a, float(b)) for a, b in (l.split(",")[:2] for l in baixar(FED.format(codigo)).strip().splitlines()[1:]) if b not in ("", ".")][-14:]


def valor(pts, conta, fmt):
    """Número pronto para mostrar, no último e no penúltimo mês."""
    def um(i):
        a, b = pts[i][1], pts[i - 1][1] if len(pts) > abs(i) else None
        if conta in ("var", "dif", "dif_mil") and b is None:
            return None
        n = {"nivel": lambda: a, "mil": lambda: a / 1000, "var": lambda: (a / b - 1) * 100, "dif": lambda: a - b, "dif_mil": lambda: (a - b) / 1000}[conta]()
        return fmt.format(n).replace(".", ",").replace("-", "−")
    return um(-1), um(-2)


def resultados(vistos, avisos):
    """Séries oficiais que ganharam número novo desde a última edição. Devolve as novidades e o que já foi visto."""
    novos, agora = {}, dict(vistos or {})
    for origem, cod, nome, pais, hora, conta, fmt, chave, busca in SERIES:
        try:
            pts = serie(origem, cod)
            marca = str(pts[-1][1]) if cod in DIARIAS else pts[-1][0]
            if vistos is not None and cod in vistos and vistos[cod] != marca:
                atual, ant = valor(pts, conta, fmt)
                novos[(pais, chave)] = {"nome": nome, "pais": pais, "hora": hora, "atual": atual, "ant": ant, "proj": None, "imp": 3, "chave": chave, "fonte": "Banco Central" if origem == "BC" else "Fed de St. Louis"}
            agora[cod] = marca
        except Exception as e:
            avisos.append(f"{nome}: a fonte oficial não respondeu ({type(e).__name__})")
    return novos, agora


def do_dia(dia, novos, titulos):
    """Junta a agenda do mundo todo com os resultados oficiais e procura a manchete de cada um."""
    lista = []
    try:
        eventos = json.loads((RAIZ / "dados/agenda/semana.json").read_text(encoding="utf-8"))["eventos"]
    except Exception:
        eventos = []
    novos = dict(novos)
    for e in eventos:
        if e["dia"] != dia or e["imp"] < 2 or e["chave"] in ("focus", "fedspeech"):
            continue
        o = novos.pop((e["pais"], e["chave"]), None)
        lista.append({"nome": e["nome"], "pais": e["pais"], "hora": e["hora"], "atual": e.get("atual") or (o or {}).get("atual"), "proj": e.get("proj"), "ant": e.get("ant") or (o or {}).get("ant"),
                      "imp": e["imp"], "chave": e["chave"], "fonte": (o or {}).get("fonte") or e["fonte"]})
    lista += novos.values()
    for i in lista:
        busca = next((s[8] for s in SERIES if s[7] == i["chave"] and s[3] == i["pais"]), None)
        m = next((n for n in titulos if busca and re.search(busca, n["limpo"])), None)
        if m:
            i["manchete"] = {"t": m["t"], "url": m["url"], "fonte": m["fonte"]}
    return sorted(lista, key=lambda i: (-i["imp"], i["hora"] or "99"))[:10]


# ---------- quanto o mercado andou ----------
def velas_yahoo(ticker):
    import yfinance as yf
    t = yf.Ticker(ticker).history(period="60d", interval="5m")["Close"].dropna()
    return [(i.to_pydatetime().astimezone(BRT), float(c)) for i, c in t.items()], 5


def velas_site():
    """Reserva: as velas de 1 hora que o robô do site já guarda."""
    v = json.loads((RAIZ / "dados/ibov/velas_60min.json").read_text(encoding="utf-8"))["velas"]
    return [(dt.datetime.fromtimestamp(x["t"], BRT), float(x["c"])) for x in v], 60


def fechamentos(ticker=None):
    """Fechamento oficial de cada dia. As velas curtas não incluem o leilão do fim do pregão."""
    if ticker:
        import yfinance as yf
        t = yf.Ticker(ticker).history(period="60d")["Close"].dropna()
        return {i.date().isoformat(): float(c) for i, c in t.items()}
    return {v["t"]: float(v["c"]) for v in json.loads((RAIZ / "dados/ibov/velas_diarias.json").read_text(encoding="utf-8"))["velas"]}


def reacao(dia, hora, velas, passo, fecha):
    """Compara o movimento depois da divulgação com o que é normal no mesmo horário nos 20 pregões anteriores."""
    dias = {}
    for t, c in velas:
        dias.setdefault(t.date().isoformat(), []).append((t, c))
    ordem = sorted(dias)
    if dia not in dias:
        return {"estado": "fechada"}
    janela, delta = max(30, passo), dt.timedelta(minutes=passo)

    def mede(d):
        b, p = dias[d], ordem.index(d)
        vespera = fecha.get(ordem[p - 1]) if p else None
        if hora is None:
            return ("dia", (fecha[d] / vespera - 1) * 100) if vespera and d in fecha else None
        h = dt.datetime.combine(b[0][0].date(), dt.time.fromisoformat(hora), BRT)
        if h >= b[-1][0] + delta:
            return ("depois", None)
        if h <= b[0][0]:
            if not vespera:
                return None
            tipo, base, fim = "abertura", vespera, b[0][0] + dt.timedelta(minutes=janela)
        else:
            antes = [c for t, c in b if t + delta <= h]
            if not antes:
                return None
            tipo, base, fim = "hora", antes[-1], h + dt.timedelta(minutes=janela)
        depois = [c for t, c in b if t + delta <= fim] or [b[0][1]]
        return tipo, (depois[-1] / base - 1) * 100

    r = mede(dia)
    if r is None or r[1] is None:
        return {"estado": "depois" if r else "sem_dado"}
    outros = [abs(m[1]) for m in (mede(d) for d in ordem[max(0, ordem.index(dia) - 20):ordem.index(dia)]) if m and m[1] is not None]
    if len(outros) < 5:
        return {"estado": "sem_dado"}
    normal = statistics.median(outros)
    return {"estado": "ok", "tipo": r[0], "var": round(r[1], 2), "normal": round(normal, 2), "vezes": round(abs(r[1]) / normal, 1) if normal else 0,
            "grande": abs(r[1]) >= max(MINIMO, VEZES * normal), "janela": janela}


def pct(v, sinal=True):
    return (("+" if v > 0 else "−" if v < 0 else "") if sinal else "") + f"{abs(v):.2f}%".replace(".", ",")


def concluir(ind, bolsa, dolar):
    """Os dois robôs comparam o que viram e fecham uma conclusão só."""
    if bolsa["estado"] != "ok":
        ind["veredito"], ind["frase"] = {"fechada": ("Bolsa fechada", "Não houve pregão no Brasil."), "depois": ("Saiu com a bolsa fechada", "A reação aparece no próximo pregão."),
                                         "sem_dado": ("Sem medida", "Faltaram dados para comparar.")}[bolsa["estado"]]
        return ind
    quando = {"abertura": "da véspera até o começo do pregão", "dia": "no dia inteiro", "hora": f"nos {bolsa['janela']} minutos seguintes"}[bolsa["tipo"]]
    verbo = "ficou parada" if abs(bolsa["var"]) < .005 else ("subiu " if bolsa["var"] > 0 else "caiu ") + pct(bolsa["var"], False)
    ind["frase"] = f"A bolsa {verbo} {quando}. O normal é {pct(bolsa['normal'], False)}."
    if bolsa["tipo"] == "dia":
        ind["frase"] += " A hora de saída não foi confirmada, então vale o dia todo."
    ok = dolar and dolar["estado"] == "ok"
    if ok:
        ind["frase"] += f" O dólar {'ficou parado' if abs(dolar['var']) < .005 else ('subiu ' if dolar['var'] > 0 else 'caiu ') + pct(dolar['var'], False)}; o normal é {pct(dolar['normal'], False)}."
        ind["veredito"] = "Mexeu" if bolsa["grande"] and dolar["grande"] else "Sinal misto" if bolsa["grande"] or dolar["grande"] else "Não mexeu"
        ind["conferencia"] = "Repórter e Editor concordam." if bolsa["grande"] == dolar["grande"] else "Repórter e Editor discordam: só um dos mercados saiu do normal."
    else:
        ind["veredito"] = "Mexeu" if bolsa["grande"] else "Não mexeu"
        ind["conferencia"] = "Só a bolsa foi medida; faltou o dólar para o Editor conferir."
    ind["bolsa"], ind["dolar"] = bolsa, dolar if ok else None
    return ind


def analisar(dia, lista, velas=None):
    """Mede cada indicador. Devolve o dia usado (o último pregão, se a bolsa não abriu) e a lista pronta."""
    ib, dol = velas or (None, None)
    if velas is None:
        try:
            ib = (*velas_yahoo("^BVSP"), fechamentos("^BVSP"))
        except Exception as e:
            print("Ibovespa por 5 minutos:", e, file=sys.stderr); ib = (*velas_site(), fechamentos())
        try:
            dol = (*velas_yahoo("BRL=X"), fechamentos("BRL=X"))
        except Exception as e:
            print("Dólar por 5 minutos:", e, file=sys.stderr)
    for i in lista:
        concluir(i, reacao(dia, i["hora"], *ib), reacao(dia, i["hora"], *dol) if dol else None)
    pre = [i for i in lista if i.get("bolsa") and i["bolsa"]["tipo"] == "abertura"]
    for i in lista:                      # divulgações coladas não dão para separar
        junto = [j["nome"] for j in lista if j is not i and i["hora"] and j["hora"] and (j["hora"] == i["hora"] or (i in pre and j in pre))]
        if junto:
            i["junto"] = "Não dá para separar do efeito de " + " e ".join(junto[:2]) + (", que saiu" if len(junto) == 1 else ", que saíram") + (" também antes da abertura." if i in pre else " na mesma hora.")
    return lista


# ---------- Focus ----------
ARTIGO = {"Inflação (IPCA)": "a inflação", "PIB": "o PIB", "Dólar no fim do ano": "o dólar", "Selic no fim do ano": "a Selic"}
FOCUS = [("IPCA", "Inflação (IPCA)", 2, "%"), ("PIB Total", "PIB", 2, "%"), ("Câmbio", "Dólar no fim do ano", 2, "R$"), ("Selic", "Selic no fim do ano", 2, "%")]


arred = lambda v, c: float(Decimal(str(v)).quantize(Decimal(1).scaleb(-c), ROUND_HALF_UP))      # 5,675 vira 5,68, como no site


def focus(dia, avisos, so_arquivo=False):
    """Toda segunda: o que o mercado espera agora contra uma semana antes."""
    hoje = dt.date.fromisoformat(dia)
    sexta = hoje - dt.timedelta(days=hoje.weekday() + 3)
    antes_de, anos, linhas = (sexta - dt.timedelta(days=7)).isoformat(), [str(hoje.year), str(hoje.year + 1)], []
    for ind, *_ in FOCUS:
        try:
            if so_arquivo:
                raise RuntimeError("arquivo")
            f = quote(f"Indicador eq '{ind}' and (DataReferencia eq '{anos[0]}' or DataReferencia eq '{anos[1]}') and baseCalculo eq 0", safe="'()")
            linhas += [(x["Indicador"], x["DataReferencia"], x["Data"], float(x["Mediana"])) for x in json.loads(baixar(
                f"https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?$filter={f}&$orderby=Data%20desc&$top=80&$format=json&$select=Indicador,Data,DataReferencia,Mediana"))["value"]]
        except Exception as e:
            if not so_arquivo:
                avisos.append(f"Focus pelo arquivo do site ({type(e).__name__})")
            linhas += [(x["Indicador"], x["DataReferencia"], x["Data"], float(x["Mediana"])) for x in csv.DictReader(open(RAIZ / "dados/focus.csv", encoding="utf-8")) if x["Indicador"] == ind and x["DataReferencia"] in anos]
    itens = []
    for ind, nome, casas, un in FOCUS:
        for ano in anos:
            s = sorted((d, v) for i, a, d, v in linhas if i == ind and a == ano and d <= sexta.isoformat())
            velho = [v for d, v in s if d <= antes_de]
            if s and velho:
                itens.append({"nome": nome, "ano": ano, "agora": arred(s[-1][1], casas), "antes": arred(velho[-1], casas), "un": un})
    if not itens:
        return None
    mv = lambda f: [f"{ARTIGO[i['nome']]} de {i['ano']}" for i in itens if f(i["agora"], i["antes"])]
    sobe, cai = mv(lambda a, b: a > b), mv(lambda a, b: a < b)
    junta = lambda l: ", ".join(l[:-1]) + " e " + l[-1] if len(l) > 1 else l[0]
    partes = ([f"O mercado espera mais para {junta(sobe)}."] if sobe else []) + ([f"{'E' if sobe else 'O mercado espera'} menos para {junta(cai)}."] if cai else [])
    return {"ate": sexta.isoformat(), "itens": itens, "frase": " ".join(partes) + (" O resto ficou igual." if partes and len(sobe) + len(cai) < len(itens) else "") or "Nada mudou em uma semana."}
